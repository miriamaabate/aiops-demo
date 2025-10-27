#!/usr/bin/env python3
"""Network tools for Strands agents"""

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent.parent))

from common.db_clients import get_influx, get_neo4j, get_redis
from models.anomaly_detector import AnomalyDetector
import logging

logger = logging.getLogger(__name__)

# Initialize clients
try:
    influx = get_influx()
    neo4j = get_neo4j()
    redis = get_redis()
    detector = AnomalyDetector()
except Exception as e:
    logger.warning(f"Database clients not initialized: {e}")
    influx = neo4j = redis = detector = None

def get_node_metrics(node_id: str, timerange: str = "5m") -> dict:
    """Get current metrics for a network node
    
    Args:
        node_id: Node identifier (e.g., "core-1")
        timerange: Time range for metrics (default: "5m")
        
    Returns:
        Dict with node metrics and status
    """
    try:
        # Try Redis cache first
        if redis:
            cached = redis.get(f"metrics:{node_id}")
            if cached:
                return {
                    "node_id": node_id,
                    "source": "cache",
                    **cached
                }
        
        # Query InfluxDB
        if influx:
            metrics = influx.query_metrics(node_id, timerange)
            if metrics:
                latest = metrics[-1]
                status = "normal"
                if latest["cpu"] > 95 or latest["memory"] > 90:
                    status = "critical"
                elif latest["cpu"] > 80 or latest["memory"] > 75:
                    status = "warning"
                
                return {
                    "node_id": node_id,
                    "source": "influxdb",
                    "cpu": latest["cpu"],
                    "memory": latest["memory"],
                    "bandwidth": latest["bandwidth"],
                    "status": status,
                    "timestamp": latest["time"]
                }
        
        return {"node_id": node_id, "status": "no_data", "error": "No metrics available"}
        
    except Exception as e:
        logger.error(f"Error getting metrics for {node_id}: {e}")
        return {"node_id": node_id, "error": str(e)}

def get_topology_info(node_id: str = None) -> dict:
    """Get network topology information
    
    Args:
        node_id: Optional node ID to get neighbors for specific node
        
    Returns:
        Dict with topology information
    """
    try:
        if not neo4j:
            return {"error": "Neo4j not available"}
        
        if node_id:
            neighbors = neo4j.get_neighbors(node_id)
            return {
                "node_id": node_id,
                "neighbors": [n["node"] for n in neighbors],
                "neighbor_count": len(neighbors)
            }
        else:
            topology = neo4j.get_topology()
            return {
                "total_nodes": len(topology),
                "topology": topology[:10]  # Return first 10 for brevity
            }
            
    except Exception as e:
        logger.error(f"Error getting topology: {e}")
        return {"error": str(e)}

def correlate_events(node_id: str) -> dict:
    """Correlate events for a node and its neighbors
    
    Args:
        node_id: Node identifier
        
    Returns:
        Dict with correlation analysis
    """
    try:
        if not neo4j:
            return {"error": "Neo4j not available"}
        
        # Get neighbors
        neighbors = neo4j.get_neighbors(node_id)
        affected_nodes = [node_id] + [n["node"]["id"] for n in neighbors]
        
        # Check metrics for all nodes
        issues = []
        for nid in affected_nodes:
            metrics = get_node_metrics(nid)
            if metrics.get("status") in ["warning", "critical"]:
                issues.append({
                    "node_id": nid,
                    "status": metrics.get("status"),
                    "cpu": metrics.get("cpu"),
                    "memory": metrics.get("memory")
                })
        
        # Determine correlation type
        if len(issues) > 2:
            correlation = "widespread_issue"
            root_cause = "Possible upstream or systemic problem affecting multiple nodes"
        elif len(issues) == 2:
            correlation = "correlated_failure"
            root_cause = "Two connected nodes affected - possible link or shared resource issue"
        elif len(issues) == 1:
            correlation = "isolated_issue"
            root_cause = "Single node problem - likely node-specific issue"
        else:
            correlation = "none"
            root_cause = "No issues detected"
        
        return {
            "node_id": node_id,
            "correlation": correlation,
            "affected_nodes": issues,
            "affected_count": len(issues),
            "root_cause": root_cause
        }
        
    except Exception as e:
        logger.error(f"Error correlating events for {node_id}: {e}")
        return {"node_id": node_id, "error": str(e)}

def execute_network_action(node_id: str, action: str, reason: str = "") -> dict:
    """Execute a network remediation action (simulated)
    
    Args:
        node_id: Node identifier
        action: Action to execute (restart, reroute, isolate, monitor)
        reason: Reason for the action
        
    Returns:
        Dict with action result
    """
    valid_actions = {
        "restart": f"Restarting node {node_id} to clear high resource usage",
        "reroute": f"Rerouting traffic away from {node_id} to reduce load",
        "isolate": f"Isolating node {node_id} for investigation",
        "monitor": f"Increasing monitoring frequency for {node_id}",
        "reduce_load": f"Reducing traffic load on {node_id}",
        "failover": f"Initiating failover from {node_id} to backup node"
    }
    
    if action not in valid_actions:
        return {
            "node_id": node_id,
            "action": action,
            "status": "failed",
            "error": f"Unknown action. Valid actions: {list(valid_actions.keys())}"
        }
    
    # Simulate action execution
    return {
        "node_id": node_id,
        "action": action,
        "status": "executed",
        "message": valid_actions[action],
        "reason": reason,
        "timestamp": "now"
    }

def analyze_alarm(alarm_data: dict) -> dict:
    """Analyze if an alarm is real or false positive
    
    Args:
        alarm_data: Dict with alarm information (cpu, memory, bandwidth)
        
    Returns:
        Dict with classification result
    """
    try:
        if not detector:
            return {"error": "Detector not available"}
        
        features = [
            alarm_data.get("cpu", 0),
            alarm_data.get("memory", 0),
            alarm_data.get("bandwidth", 500)
        ]
        
        classification, confidence = detector.classify_alarm(features)
        severity = detector.get_severity(alarm_data)
        
        return {
            "node_id": alarm_data.get("node_id"),
            "classification": "real_alarm" if classification == 1 else "false_positive",
            "confidence": round(confidence, 2),
            "severity": severity,
            "recommendation": "Immediate action required" if severity == "critical" else "Monitor situation"
        }
        
    except Exception as e:
        logger.error(f"Error analyzing alarm: {e}")
        return {"error": str(e)}

def get_node_history(node_id: str, hours: int = 1) -> dict:
    """Get historical metrics for a node
    
    Args:
        node_id: Node identifier
        hours: Number of hours of history
        
    Returns:
        Dict with historical data
    """
    try:
        if not influx:
            return {"error": "InfluxDB not available"}
        
        metrics = influx.query_metrics(node_id, f"{hours}h")
        
        if not metrics:
            return {"node_id": node_id, "history": [], "message": "No historical data"}
        
        # Calculate statistics
        cpu_values = [m["cpu"] for m in metrics]
        memory_values = [m["memory"] for m in metrics]
        
        return {
            "node_id": node_id,
            "period": f"{hours}h",
            "data_points": len(metrics),
            "cpu_avg": round(sum(cpu_values) / len(cpu_values), 2),
            "cpu_max": round(max(cpu_values), 2),
            "memory_avg": round(sum(memory_values) / len(memory_values), 2),
            "memory_max": round(max(memory_values), 2),
            "trend": "increasing" if cpu_values[-1] > cpu_values[0] else "decreasing"
        }
        
    except Exception as e:
        logger.error(f"Error getting history for {node_id}: {e}")
        return {"node_id": node_id, "error": str(e)}

# Tool registry for easy access
TOOLS = {
    "get_node_metrics": get_node_metrics,
    "get_topology_info": get_topology_info,
    "correlate_events": correlate_events,
    "execute_network_action": execute_network_action,
    "analyze_alarm": analyze_alarm,
    "get_node_history": get_node_history
}

if __name__ == "__main__":
    # Test tools
    print("Testing network tools...")
    print("\n1. Get node metrics:")
    print(get_node_metrics("core-1"))
    
    print("\n2. Get topology info:")
    print(get_topology_info("core-1"))
    
    print("\n3. Correlate events:")
    print(correlate_events("core-1"))
    
    print("\n4. Execute action:")
    print(execute_network_action("core-1", "monitor", "High CPU detected"))
    
    print("\n5. Analyze alarm:")
    print(analyze_alarm({"node_id": "core-1", "cpu": 95, "memory": 85, "bandwidth": 200}))
