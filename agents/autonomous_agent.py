#!/usr/bin/env python3
"""Autonomous agent that monitors and automatically remediates network issues"""

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent.parent))

import time
import asyncio
import logging
from datetime import datetime
from common.db_clients import get_redis, get_influx
from common.config import config
import httpx

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class AutonomousAgent:
    """Autonomous agent that monitors network and takes automatic actions"""
    
    def __init__(self):
        self.redis = get_redis()
        self.influx = get_influx()
        self.api_base = "http://localhost:8000/api/v1"
        self.check_interval = 30  # Check every 30 seconds
        self.action_cooldown = {}  # Track when actions were taken
        self.cooldown_period = 300  # 5 minutes cooldown per node
        
    async def monitor_loop(self):
        """Main monitoring loop"""
        logger.info("=" * 60)
        logger.info("Autonomous Agent Started")
        logger.info(f"Check interval: {self.check_interval}s")
        logger.info(f"Action cooldown: {self.cooldown_period}s")
        logger.info("=" * 60)
        
        while True:
            try:
                await self.check_and_remediate()
                await asyncio.sleep(self.check_interval)
            except Exception as e:
                logger.error(f"Error in monitoring loop: {e}")
                await asyncio.sleep(self.check_interval)
    
    async def check_and_remediate(self):
        """Check for critical nodes and take automatic action"""
        # Get all current metrics from Redis
        metric_keys = self.redis.keys("metrics:*")
        
        critical_nodes = []
        warning_nodes = []
        
        for key in metric_keys:
            metrics = self.redis.get(key)
            if not metrics:
                continue
            
            node_id = key.split(":")[1]
            cpu = metrics.get("cpu", 0)
            memory = metrics.get("memory", 0)
            
            # Check if node is critical
            if cpu > 95 or memory > 90:
                critical_nodes.append({
                    "node_id": node_id,
                    "cpu": cpu,
                    "memory": memory,
                    "severity": "critical"
                })
            elif cpu > 80 or memory > 75:
                warning_nodes.append({
                    "node_id": node_id,
                    "cpu": cpu,
                    "memory": memory,
                    "severity": "warning"
                })
        
        # Take action on critical nodes
        for node in critical_nodes:
            await self.handle_critical_node(node)
        
        # Log monitoring status periodically
        if len(critical_nodes) > 0 or len(warning_nodes) > 0:
            logger.info(f"Status: {len(critical_nodes)} critical, {len(warning_nodes)} warning nodes")
    
    async def handle_critical_node(self, node):
        """Handle a critical node with automatic remediation"""
        node_id = node["node_id"]
        
        # Check cooldown - don't act on same node too frequently
        current_time = time.time()
        last_action_time = self.action_cooldown.get(node_id, 0)
        
        if current_time - last_action_time < self.cooldown_period:
            # Still in cooldown period
            return
        
        # Check if node was already restarted
        restart_key = f"restart:{node_id}"
        if self.redis.exists(restart_key):
            # Node already restarted, skip
            return
        
        logger.info(f"🚨 CRITICAL NODE DETECTED: {node_id} (CPU: {node['cpu']:.1f}%, Memory: {node['memory']:.1f}%)")
        
        # Analyze the alarm
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                # Step 1: Analyze alarm
                logger.info(f"🔍 Master Agent analyzing {node_id}...")
                
                alarm_data = {
                    "node_id": node_id,
                    "type": "high_cpu" if node["cpu"] > 95 else "high_memory",
                    "severity": "critical",
                    "cpu": node["cpu"],
                    "memory": node["memory"],
                    "bandwidth": None
                }
                
                analysis_response = await client.post(
                    f"{self.api_base}/alarms/analyze",
                    json=alarm_data
                )
                
                if analysis_response.status_code == 200:
                    analysis = analysis_response.json()
                    recommended_action = analysis.get("recommended_action", "monitor")
                    agent = analysis.get("agent", "RuleBasedAnalysis")
                    
                    logger.info(f"✓ Analysis complete: {agent} recommends '{recommended_action}'")
                    
                    # Step 2: Execute recommended action if it's restart or reroute
                    if recommended_action in ["restart", "reroute"]:
                        logger.info(f"⚡ Autonomous Agent executing '{recommended_action}' on {node_id}...")
                        
                        action_response = await client.post(
                            f"{self.api_base}/actions/execute",
                            json={
                                "node_id": node_id,
                                "action": recommended_action,
                                "reason": f"Autonomous remediation: {analysis.get('root_cause', 'Critical resource exhaustion')}"
                            }
                        )
                        
                        if action_response.status_code == 200:
                            logger.info(f"✅ Action '{recommended_action}' executed successfully on {node_id}")
                            
                            # Update cooldown
                            self.action_cooldown[node_id] = current_time
                            
                            # Publish activity to Redis for UI
                            activity = {
                                "agent": "Autonomous Agent",
                                "action": f"Automatically executed {recommended_action} on {node_id} (CPU: {node['cpu']:.1f}%, Memory: {node['memory']:.1f}%)",
                                "target": node_id,
                                "timestamp": datetime.now().isoformat(),
                                "type": "autonomous_action",
                                "recommended_action": recommended_action
                            }
                            
                            self.redis.publish("agent_activity", activity)
                            
                        else:
                            logger.error(f"❌ Failed to execute action: {action_response.status_code}")
                    else:
                        logger.info(f"ℹ️ Action '{recommended_action}' does not require immediate execution")
                        
                else:
                    logger.error(f"❌ Analysis failed: {analysis_response.status_code}")
                    
        except Exception as e:
            logger.error(f"❌ Error handling critical node {node_id}: {e}")

async def main():
    """Main entry point"""
    agent = AutonomousAgent()
    await agent.monitor_loop()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("\n👋 Autonomous Agent stopped")
