#!/usr/bin/env python3
"""Strands-based network agents for autonomous network management"""

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent.parent))

import httpx
import json
import logging
from typing import Dict, List, Any
from common.config import config
from agents.tools import (
    get_node_metrics, get_topology_info, correlate_events,
    execute_network_action, analyze_alarm, get_node_history
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class OllamaModel:
    """Simple Ollama model wrapper for LLM inference"""
    
    def __init__(self, host=None, model_id=None):
        self.host = host or config.get("ollama.host")
        self.model_id = model_id or config.get("ollama.model")
        self.timeout = config.get("ollama.timeout", 120)
        logger.info(f"Ollama Model: {self.model_id} @ {self.host}")
    
    def generate(self, prompt: str, system: str = "", max_tokens: int = 512) -> str:
        """Generate response from Ollama"""
        try:
            response = httpx.post(
                f"{self.host}/api/generate",
                json={
                    "model": self.model_id,
                    "prompt": prompt,
                    "system": system,
                    "stream": False,
                    "options": {
                        "temperature": 0.3,
                        "num_predict": max_tokens
                    }
                },
                timeout=self.timeout
            )
            
            if response.status_code == 200:
                return response.json().get("response", "")
            else:
                logger.error(f"Ollama error: {response.status_code}")
                return f"Error: Unable to generate response (status {response.status_code})"
                
        except httpx.ConnectError:
            logger.error("Cannot connect to Ollama. Is it running?")
            return "Error: Ollama service not available. Run: ollama serve"
        except Exception as e:
            logger.error(f"Ollama generation error: {e}")
            return f"Error: {str(e)}"

class NetworkAgent:
    """Base network agent with LLM capabilities"""
    
    def __init__(self, name: str, system_prompt: str, model: OllamaModel):
        self.name = name
        self.system_prompt = system_prompt
        self.model = model
        logger.info(f"Agent initialized: {name}")
    
    def process(self, message: str, context: Dict = None) -> str:
        """Process a message with optional context"""
        prompt = message
        if context:
            prompt = f"{message}\n\nContext:\n{json.dumps(context, indent=2)}"
        
        return self.model.generate(prompt, self.system_prompt)

class MasterAgent(NetworkAgent):
    """Master orchestrator agent - triages alarms to specialist agents"""
    
    def __init__(self, model: OllamaModel):
        super().__init__(
            "MasterAgent",
            """You are a network operations master coordinator. Your role is to:
1. Analyze network alarms and determine severity
2. Identify which domain is affected (fixed network, mobile network, or security)
3. Provide clear, concise triage decisions
4. Be direct and actionable in your responses

Keep responses brief and focused on the key issue and recommended action.""",
            model
        )
    
    def triage(self, alarm: Dict) -> str:
        """Triage alarm to appropriate domain"""
        node_id = alarm.get("node_id", "")
        node_type = node_id.split("-")[0] if "-" in node_id else "unknown"
        
        # Simple rule-based triage
        if node_type in ["core", "backbone", "access"]:
            return "fixed_network"
        elif node_type == "mobile":
            return "mobile_network"
        else:
            return "security"
    
    def analyze_alarm(self, alarm: Dict) -> Dict:
        """Analyze alarm and provide triage decision"""
        domain = self.triage(alarm)
        
        # Get additional context
        node_id = alarm.get("node_id")
        metrics = get_node_metrics(node_id)
        correlation = correlate_events(node_id)
        
        # Generate analysis
        prompt = f"""Analyze this network alarm:

Node: {node_id}
Type: {alarm.get('type', 'unknown')}
Severity: {alarm.get('severity', 'unknown')}
Current Metrics: CPU={metrics.get('cpu')}%, Memory={metrics.get('memory')}%
Correlation: {correlation.get('correlation')}
Affected Nodes: {correlation.get('affected_count', 0)}

Provide a brief analysis (2-3 sentences) and recommend next steps."""
        
        analysis = self.process(prompt)
        
        return {
            "agent": self.name,
            "domain": domain,
            "node_id": node_id,
            "analysis": analysis,
            "metrics": metrics,
            "correlation": correlation
        }

class FixedNetworkAgent(NetworkAgent):
    """Fixed network specialist - handles core, backbone, and access network issues"""
    
    def __init__(self, model: OllamaModel):
        super().__init__(
            "FixedNetworkAgent",
            """You are a fixed network operations specialist. You analyze:
- Core router issues (high availability, routing protocols)
- Backbone network problems (capacity, latency, connectivity)
- Access network faults (last-mile connectivity, customer impact)

Provide specific technical recommendations for network engineers.
Focus on root cause, impact assessment, and remediation steps.""",
            model
        )
    
    def analyze(self, alarm: Dict) -> Dict:
        """Analyze fixed network issue"""
        node_id = alarm["node_id"]
        
        # Gather comprehensive data
        metrics = get_node_metrics(node_id)
        topology = get_topology_info(node_id)
        correlation = correlate_events(node_id)
        history = get_node_history(node_id, hours=1)
        alarm_analysis = analyze_alarm(alarm)
        
        # Build detailed prompt
        prompt = f"""Analyze this fixed network issue:

NODE INFORMATION:
- ID: {node_id}
- Type: {alarm.get('node_type', 'unknown')}
- Region: {alarm.get('region', 'unknown')}

CURRENT METRICS:
- CPU: {metrics.get('cpu')}%
- Memory: {metrics.get('memory')}%
- Bandwidth: {metrics.get('bandwidth')} Mbps
- Status: {metrics.get('status')}

HISTORICAL TREND:
- CPU Average: {history.get('cpu_avg')}%
- CPU Max: {history.get('cpu_max')}%
- Trend: {history.get('trend')}

TOPOLOGY:
- Neighbors: {topology.get('neighbor_count', 0)}
- Correlation: {correlation.get('correlation')}
- Affected Nodes: {correlation.get('affected_count', 0)}

ALARM CLASSIFICATION:
- Type: {alarm_analysis.get('classification')}
- Confidence: {alarm_analysis.get('confidence')}
- Severity: {alarm_analysis.get('severity')}

Provide:
1. Root Cause Analysis (1-2 sentences)
2. Impact Assessment (1 sentence)
3. Recommended Actions (2-3 specific steps)"""
        
        analysis = self.process(prompt)
        
        # Determine recommended action
        recommended_action = self._determine_action(metrics, correlation)
        
        return {
            "agent": self.name,
            "node_id": node_id,
            "analysis": analysis,
            "metrics": metrics,
            "correlation": correlation,
            "history": history,
            "alarm_classification": alarm_analysis,
            "recommended_action": recommended_action
        }
    
    def _determine_action(self, metrics: Dict, correlation: Dict) -> str:
        """Determine recommended remediation action"""
        cpu = metrics.get("cpu", 0)
        memory = metrics.get("memory", 0)
        affected_count = correlation.get("affected_count", 0)
        
        if cpu > 95 or memory > 90:
            if affected_count > 2:
                return "reroute"  # Widespread issue, reroute traffic
            else:
                return "restart"  # Isolated high utilization, restart node
        elif cpu > 80 or memory > 75:
            return "monitor"  # Warning level, increase monitoring
        else:
            return "none"  # No action needed

class MobileNetworkAgent(NetworkAgent):
    """Mobile network specialist - handles RAN, packet core, and mobility issues"""
    
    def __init__(self, model: OllamaModel):
        super().__init__(
            "MobileNetworkAgent",
            """You are a mobile network operations specialist. You analyze:
- Radio Access Network (RAN) issues
- Packet core problems
- Handover and mobility management
- Signal quality and capacity issues

Provide mobile-specific technical recommendations.""",
            model
        )
    
    def analyze(self, alarm: Dict) -> Dict:
        """Analyze mobile network issue"""
        node_id = alarm["node_id"]
        metrics = get_node_metrics(node_id)
        correlation = correlate_events(node_id)
        
        prompt = f"""Analyze this mobile network issue:

Node: {node_id}
Metrics: CPU={metrics.get('cpu')}%, Memory={metrics.get('memory')}%
Correlation: {correlation.get('correlation')}

Provide mobile-specific analysis and recommendations."""
        
        analysis = self.process(prompt)
        
        return {
            "agent": self.name,
            "node_id": node_id,
            "analysis": analysis,
            "metrics": metrics,
            "correlation": correlation
        }

class SecurityAgent(NetworkAgent):
    """Security specialist - handles security events and anomalies"""
    
    def __init__(self, model: OllamaModel):
        super().__init__(
            "SecurityAgent",
            """You are a network security specialist. You analyze:
- Security anomalies and threats
- Unusual traffic patterns
- Potential attacks or breaches
- Access control issues

Provide security-focused recommendations.""",
            model
        )

class NetworkSwarm:
    """Swarm orchestrator for multi-agent coordination"""
    
    def __init__(self, use_ollama=True):
        self.use_ollama = use_ollama
        
        if use_ollama:
            try:
                model = OllamaModel()
                # Test connection
                test_response = model.generate("test", max_tokens=10)
                if "Error" in test_response:
                    logger.warning("Ollama not available, using rule-based mode")
                    self.use_ollama = False
            except:
                logger.warning("Ollama not available, using rule-based mode")
                self.use_ollama = False
        
        if self.use_ollama:
            model = OllamaModel()
            self.master = MasterAgent(model)
            self.fixed_network = FixedNetworkAgent(model)
            self.mobile_network = MobileNetworkAgent(model)
            self.security = SecurityAgent(model)
            logger.info("✓ Network Swarm initialized with Ollama")
        else:
            self.master = None
            self.fixed_network = None
            self.mobile_network = None
            self.security = None
            logger.info("✓ Network Swarm initialized in rule-based mode")
    
    def process_alarm(self, alarm: Dict) -> Dict:
        """Process alarm through swarm"""
        if self.use_ollama and self.master:
            # AI-powered analysis
            domain = self.master.triage(alarm)
            
            if domain == "fixed_network":
                result = self.fixed_network.analyze(alarm)
            elif domain == "mobile_network":
                result = self.mobile_network.analyze(alarm)
            else:
                result = {"agent": "SecurityAgent", "analysis": "Security analysis pending"}
            
            result["domain"] = domain
            result["triage_by"] = "MasterAgent"
        else:
            # Rule-based analysis
            result = self._rule_based_analysis(alarm)
        
        return result
    
    def _rule_based_analysis(self, alarm: Dict) -> Dict:
        """Rule-based analysis when Ollama is not available"""
        node_id = alarm.get("node_id")
        metrics = get_node_metrics(node_id)
        correlation = correlate_events(node_id)
        alarm_analysis = analyze_alarm(alarm)
        
        # Determine domain
        node_type = node_id.split("-")[0] if "-" in node_id else "unknown"
        if node_type in ["core", "backbone", "access"]:
            domain = "fixed_network"
        elif node_type == "mobile":
            domain = "mobile_network"
        else:
            domain = "security"
        
        # Generate rule-based analysis
        cpu = metrics.get("cpu", 0)
        memory = metrics.get("memory", 0)
        affected = correlation.get("affected_count", 0)
        
        if cpu > 95 or memory > 90:
            analysis = f"CRITICAL: Node {node_id} experiencing severe resource exhaustion. "
            if affected > 2:
                analysis += f"Widespread issue affecting {affected} nodes. Recommend immediate traffic rerouting."
                action = "reroute"
            else:
                analysis += "Isolated issue. Recommend node restart to clear resources."
                action = "restart"
        elif cpu > 80 or memory > 75:
            analysis = f"WARNING: Node {node_id} showing elevated resource usage. Monitor closely for escalation."
            action = "monitor"
        else:
            analysis = f"Node {node_id} metrics within normal range. Continue standard monitoring."
            action = "none"
        
        return {
            "agent": "RuleBasedAnalysis",
            "domain": domain,
            "node_id": node_id,
            "analysis": analysis,
            "metrics": metrics,
            "correlation": correlation,
            "alarm_classification": alarm_analysis,
            "recommended_action": action,
            "triage_by": "RuleEngine"
        }

def main():
    """Test the network swarm"""
    logger.info("=" * 60)
    logger.info("Testing Network Swarm")
    logger.info("=" * 60)
    
    swarm = NetworkSwarm(use_ollama=True)
    
    test_alarm = {
        "node_id": "core-1",
        "node_type": "core",
        "region": "north",
        "type": "high_cpu",
        "severity": "critical",
        "cpu": 96,
        "memory": 88,
        "bandwidth": 150
    }
    
    logger.info("\nProcessing test alarm...")
    result = swarm.process_alarm(test_alarm)
    
    logger.info("\n" + "=" * 60)
    logger.info("Analysis Result:")
    logger.info("=" * 60)
    logger.info(f"Agent: {result.get('agent')}")
    logger.info(f"Domain: {result.get('domain')}")
    logger.info(f"Node: {result.get('node_id')}")
    logger.info(f"Recommended Action: {result.get('recommended_action')}")
    logger.info(f"\nAnalysis:\n{result.get('analysis')}")
    logger.info("=" * 60)

if __name__ == "__main__":
    main()
