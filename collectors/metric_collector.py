#!/usr/bin/env python3
"""Network metric collector - collects and stores node metrics"""

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent.parent))

import time
import random
import json
import logging
from datetime import datetime
from common.db_clients import get_influx, get_neo4j, get_kafka, get_redis
from common.config import config

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class MetricCollector:
    """Collects metrics from network nodes and stores in databases"""
    
    def __init__(self):
        self.influx = get_influx()
        self.neo4j = get_neo4j()
        self.kafka = get_kafka()
        self.redis = get_redis()
        self.nodes = []
        self.links = []
        self.iteration = 0
        
        self.load_topology()
        self.initialize_topology_db()
    
    def load_topology(self):
        """Load network topology from JSON file"""
        topo_path = Path(__file__).parent.parent / "topology" / "topology.json"
        
        if not topo_path.exists():
            logger.error(f"Topology file not found: {topo_path}")
            logger.info("Run: python topology/generator.py")
            sys.exit(1)
        
        with open(topo_path) as f:
            data = json.load(f)
            self.nodes = data["nodes"]
            self.links = data["links"]
        
        logger.info(f"Loaded topology: {len(self.nodes)} nodes, {len(self.links)} links")
    
    def initialize_topology_db(self):
        """Initialize topology in Neo4j"""
        logger.info("Initializing topology in Neo4j...")
        
        # Create nodes
        for node in self.nodes:
            self.neo4j.create_node(node)
        
        # Create links
        for link in self.links:
            self.neo4j.create_link(
                link["source"],
                link["target"],
                {"bandwidth": link["bandwidth"], "latency": link["latency"], "status": link.get("status", "active")}
            )
        
        logger.info("✓ Topology initialized in Neo4j")
    
    def collect_metrics(self):
        """Collect metrics from all nodes"""
        self.iteration += 1
        timestamp = datetime.now()
        
        # Clear old alarms from Redis to keep synchronized with current state
        old_alarm_keys = self.redis.keys("alarm:*")
        for key in old_alarm_keys:
            self.redis.delete(key)
        
        # Get restarted nodes from Redis
        restart_keys = self.redis.keys("restart:*")
        restarted_node_ids = set()
        for key in restart_keys:
            restart_data = self.redis.get(key)
            if restart_data:
                restarted_node_ids.add(restart_data.get("node_id"))
        
        # Select nodes for faults: ~2 critical nodes, ~3 warning nodes
        total_nodes = len(self.nodes)
        max_critical = 2  # Fixed at 2 critical nodes
        max_warning = 3   # Fixed at 3 warning nodes
        
        # Exclude recently restarted nodes from fault injection
        eligible_node_ids = [n["id"] for n in self.nodes if n["id"] not in restarted_node_ids]
        
        critical_node_ids = set(random.sample(eligible_node_ids, min(max_critical, len(eligible_node_ids))))
        remaining_ids = [nid for nid in eligible_node_ids if nid not in critical_node_ids]
        warning_node_ids = set(random.sample(remaining_ids, min(max_warning, len(remaining_ids))))
        
        for node in self.nodes:
            # Check if node was recently restarted (keep green for 5 minutes)
            if node["id"] in restarted_node_ids:
                # Keep metrics healthy
                node["cpu"] = 20 + random.uniform(0, 20)
                node["memory"] = 30 + random.uniform(0, 20)
                node["bandwidth"] = 400 + random.uniform(0, 200)
                node["latency"] = 5 + random.uniform(-2, 2)
            elif node["id"] in critical_node_ids:
                # Critical: high CPU/memory
                node["cpu"] = 90 + random.uniform(0, 10)
                node["memory"] = 85 + random.uniform(0, 15)
                node["bandwidth"] = 300 + random.uniform(-100, 200)
                node["latency"] = 10 + random.uniform(-3, 5)
            elif node["id"] in warning_node_ids:
                # Warning: moderate CPU/memory
                node["cpu"] = 75 + random.uniform(0, 15)
                node["memory"] = 70 + random.uniform(0, 15)
                node["bandwidth"] = 200 + random.uniform(-50, 200)
                node["latency"] = 8 + random.uniform(-2, 4)
            else:
                # Healthy: normal variations
                cpu_variation = random.uniform(-3, 3)
                memory_variation = random.uniform(-2, 2)
                bandwidth_variation = random.uniform(-30, 30)
                
                node["cpu"] = max(10, min(70, node.get("cpu", 40) + cpu_variation))
                node["memory"] = max(20, min(65, node.get("memory", 45) + memory_variation))
                node["bandwidth"] = max(300, node.get("bandwidth", 500) + bandwidth_variation)
                node["latency"] = max(1, node.get("latency", 5) + random.uniform(-0.5, 0.5))
            
            # Round values
            node["cpu"] = round(node["cpu"], 2)
            node["memory"] = round(node["memory"], 2)
            node["bandwidth"] = round(node["bandwidth"], 2)
            node["latency"] = round(node["latency"], 2)
            
            # Write to InfluxDB
            self.influx.write_metric(
                "node_metrics",
                {
                    "node_id": node["id"],
                    "node_name": node["name"],
                    "type": node["type"],
                    "region": node["region"]
                },
                {
                    "cpu": node["cpu"],
                    "memory": node["memory"],
                    "bandwidth": node["bandwidth"],
                    "latency": node["latency"]
                }
            )
            
            # Cache latest metrics in Redis
            self.redis.set(
                f"metrics:{node['id']}",
                {
                    "cpu": node["cpu"],
                    "memory": node["memory"],
                    "bandwidth": node["bandwidth"],
                    "latency": node["latency"],
                    "timestamp": timestamp.isoformat()
                },
                ex=300  # 5 minute expiration
            )
            
            # Detect and publish alarms
            self._check_and_publish_alarms(node, timestamp)
        
        if self.iteration % 6 == 0:  # Log every minute (if 10s interval)
            logger.info(f"Collected metrics for {len(self.nodes)} nodes (iteration {self.iteration})")
    
    def _check_and_publish_alarms(self, node: dict, timestamp: datetime):
        """Check for alarm conditions and publish to Kafka"""
        alarms = []
        
        # CPU threshold (aligned with color thresholds)
        if node["cpu"] > 80:
            severity = "critical" if node["cpu"] > 95 else "warning"
            alarms.append({
                "type": "high_cpu",
                "severity": severity,
                "threshold": 80,
                "value": node["cpu"]
            })
        
        # Memory threshold (aligned with color thresholds)
        if node["memory"] > 75:
            severity = "critical" if node["memory"] > 90 else "warning"
            alarms.append({
                "type": "high_memory",
                "severity": severity,
                "threshold": 75,
                "value": node["memory"]
            })
        
        # Bandwidth threshold (low bandwidth)
        if node["bandwidth"] < 150:
            alarms.append({
                "type": "low_bandwidth",
                "severity": "warning",
                "threshold": 150,
                "value": node["bandwidth"]
            })
        
        # Publish alarms to Kafka and cache in Redis
        for alarm in alarms:
            alarm_event = {
                "node_id": node["id"],
                "node_name": node["name"],
                "node_type": node["type"],
                "region": node["region"],
                "timestamp": timestamp.isoformat(),
                **alarm
            }
            
            # Publish to Kafka
            self.kafka.send_event(
                config.get("kafka.topics.alarms"),
                alarm_event
            )
            
            # Cache in Redis for dashboard (180s expiration - 3x collection interval)
            alarm_key = f"alarm:{node['id']}:{alarm['type']}"
            self.redis.set(alarm_key, json.dumps(alarm_event), ex=180)
    
    def run(self, interval=None):
        """Run collector continuously"""
        if interval is None:
            interval = config.get("network.simulation.update_interval", 10)
        
        logger.info("=" * 60)
        logger.info("Metric Collector Started")
        logger.info(f"  Nodes: {len(self.nodes)}")
        logger.info(f"  Interval: {interval}s")
        logger.info(f"  Fault probability: {config.get('network.simulation.fault_probability', 0.05)}")
        logger.info("=" * 60)
        
        try:
            while True:
                self.collect_metrics()
                time.sleep(interval)
        except KeyboardInterrupt:
            logger.info("\nCollector stopped by user")
        except Exception as e:
            logger.error(f"Collector error: {e}", exc_info=True)

def main():
    """Main entry point"""
    collector = MetricCollector()
    collector.run()

if __name__ == "__main__":
    main()
