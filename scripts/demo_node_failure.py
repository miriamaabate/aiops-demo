#!/usr/bin/env python3
"""Demo script to simulate node failure for video demonstration"""

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent.parent))

import json
import time
import requests
from datetime import datetime
from common.db_clients import get_redis, get_influx

def simulate_node_failure(node_id: str, duration: int = 120):
    """
    Simulate a node failure by forcing critical metrics
    
    Args:
        node_id: Node to fail (e.g., 'core-1', 'backbone-5')
        duration: How long to keep node in failed state (seconds)
    """
    redis = get_redis()
    influx = get_influx()
    
    print("=" * 70)
    print("🎬 DEMO: Node Failure Simulation")
    print("=" * 70)
    print(f"Target Node: {node_id}")
    print(f"Duration: {duration} seconds")
    print(f"Started: {datetime.now().strftime('%H:%M:%S')}")
    print("=" * 70)
    
    # Store original metrics
    original_metrics = redis.get(f"metrics:{node_id}")
    
    # Set critical metrics
    critical_metrics = {
        "cpu": 98.5,
        "memory": 95.2,
        "bandwidth": 120.0,
        "latency": 15.3,
        "timestamp": datetime.now().isoformat()
    }
    
    print(f"\n📊 Setting CRITICAL metrics for {node_id}:")
    print(f"   CPU: {critical_metrics['cpu']}% (CRITICAL)")
    print(f"   Memory: {critical_metrics['memory']}% (CRITICAL)")
    print(f"   Bandwidth: {critical_metrics['bandwidth']} Mbps (LOW)")
    
    # Write to Redis (will be picked up by dashboard)
    redis.set(f"metrics:{node_id}", critical_metrics, ex=duration + 60)
    
    # Write to InfluxDB
    influx.write_metric(
        "node_metrics",
        {
            "node_id": node_id,
            "node_name": node_id,
            "type": node_id.split("-")[0],
            "region": "demo"
        },
        {
            "cpu": critical_metrics["cpu"],
            "memory": critical_metrics["memory"],
            "bandwidth": critical_metrics["bandwidth"],
            "latency": critical_metrics["latency"]
        }
    )
    
    # Create alarm in Redis
    alarm_data = {
        "node_id": node_id,
        "node_name": node_id,
        "node_type": node_id.split("-")[0],
        "region": "demo",
        "type": "high_cpu",
        "severity": "critical",
        "threshold": 80,
        "value": critical_metrics["cpu"],
        "timestamp": datetime.now().isoformat()
    }
    
    redis.set(f"alarm:{node_id}:high_cpu", json.dumps(alarm_data), ex=duration + 60)
    
    print(f"\n🚨 ALARM TRIGGERED: high_cpu (CRITICAL)")
    print(f"   Alarm cached in Redis for dashboard")
    
    # Trigger AI agent analysis
    print(f"\n🤖 Triggering AI Agent Analysis...")
    try:
        response = requests.post(
            "http://localhost:8000/api/v1/alarms/analyze",
            json={
                "node_id": node_id,
                "type": "high_cpu",
                "severity": "critical",
                "cpu": critical_metrics["cpu"],
                "memory": critical_metrics["memory"],
                "bandwidth": critical_metrics["bandwidth"]
            },
            timeout=10
        )
        
        if response.status_code == 200:
            result = response.json()
            print(f"\n✅ Agent Analysis Complete:")
            print(f"   Agent: {result.get('agent', 'Unknown')}")
            print(f"   Domain: {result.get('domain', 'Unknown')}")
            print(f"   Recommended Action: {result.get('recommended_action', 'None')}")
            print(f"\n   Analysis:")
            analysis = result.get('analysis', 'No analysis available')
            for line in analysis.split('\n')[:5]:  # First 5 lines
                print(f"   {line}")
        else:
            print(f"   ⚠️  API returned status {response.status_code}")
    except Exception as e:
        print(f"   ⚠️  Could not trigger agent: {e}")
    
    print(f"\n⏱️  Node will remain in CRITICAL state for {duration} seconds")
    print(f"   Dashboard will show RED status")
    print(f"   Alarms will be visible in Alarm Panel")
    
    # Wait for duration
    print(f"\n⏳ Waiting {duration} seconds...")
    for i in range(duration, 0, -10):
        print(f"   {i} seconds remaining...", end='\r')
        time.sleep(10)
    
    print(f"\n\n✅ Simulation complete!")
    
    # Restore original metrics if available
    if original_metrics:
        print(f"   Restoring original metrics for {node_id}")
        redis.set(f"metrics:{node_id}", original_metrics, ex=300)
    
    # Clear alarm
    redis.delete(f"alarm:{node_id}:high_cpu")
    print(f"   Alarm cleared")
    
    print(f"\n🎬 Demo Complete - {datetime.now().strftime('%H:%M:%S')}")
    print("=" * 70)

def list_available_nodes():
    """List available nodes from topology"""
    topo_path = Path(__file__).parent.parent / "topology" / "topology.json"
    
    if not topo_path.exists():
        print("❌ Topology file not found. Run: python topology/generator.py")
        return []
    
    with open(topo_path) as f:
        data = json.load(f)
        nodes = data["nodes"]
    
    print("\n📋 Available Nodes:")
    print("=" * 70)
    
    by_type = {}
    for node in nodes:
        node_type = node["type"]
        if node_type not in by_type:
            by_type[node_type] = []
        by_type[node_type].append(node["id"])
    
    for node_type, node_ids in sorted(by_type.items()):
        print(f"\n{node_type.upper()} ({len(node_ids)} nodes):")
        for i, node_id in enumerate(node_ids[:5], 1):  # Show first 5
            print(f"  {i}. {node_id}")
        if len(node_ids) > 5:
            print(f"  ... and {len(node_ids) - 5} more")
    
    print("=" * 70)
    return nodes

def main():
    """Main entry point"""
    import argparse
    
    parser = argparse.ArgumentParser(description="Simulate node failure for demo")
    parser.add_argument("--node", "-n", help="Node ID to fail (e.g., core-1)")
    parser.add_argument("--duration", "-d", type=int, default=120, help="Duration in seconds (default: 120)")
    parser.add_argument("--list", "-l", action="store_true", help="List available nodes")
    
    args = parser.parse_args()
    
    if args.list:
        list_available_nodes()
        return
    
    if not args.node:
        print("❌ Please specify a node with --node or -n")
        print("   Use --list to see available nodes")
        print("\nExample:")
        print("   python scripts/demo_node_failure.py --node core-1 --duration 120")
        return
    
    simulate_node_failure(args.node, args.duration)

if __name__ == "__main__":
    main()
