#!/usr/bin/env python3
"""Network topology generator for autonomous network demo"""

import json
import random
from pathlib import Path
from typing import List, Dict

class NetworkTopology:
    """Generate realistic network topology with multiple layers and regions"""
    
    def __init__(self):
        self.nodes = []
        self.links = []
        self.node_counter = 1
    
    def generate(self, num_nodes=66, regions=None):
        """Generate network topology
        
        Args:
            num_nodes: Total number of nodes (default: 66)
            regions: List of region names (default: ["north", "south", "central"])
        """
        if regions is None:
            regions = ["north", "south", "central"]
        
        # Define layer distribution
        layers = {
            "core": 8,        # Core routers
            "backbone": 18,   # Backbone/PE routers
            "access": 30,     # Access/CE routers
            "mobile": 10      # Mobile network elements
        }
        
        # Don't adjust - use exact numbers
        # Adjust if num_nodes differs
        # total = sum(layers.values())
        # if num_nodes != total:
        #     scale = num_nodes / total
        #     layers = {k: max(1, int(v * scale)) for k, v in layers.items()}
        
        # Generate nodes
        self._generate_nodes(layers, regions)
        
        # Generate links
        self._generate_links()
        
        return {"nodes": self.nodes, "links": self.links}
    
    def _generate_nodes(self, layers: Dict[str, int], regions: List[str]):
        """Generate network nodes"""
        for layer, count in layers.items():
            for i in range(count):
                node = {
                    "id": f"{layer}-{self.node_counter}",
                    "name": f"{layer.upper()}-{self.node_counter:03d}",
                    "type": layer,
                    "region": random.choice(regions),
                    "ip": f"10.{self.node_counter // 256}.{self.node_counter % 256}.1",
                    "status": "active",
                    "cpu": round(random.uniform(15, 45), 2),
                    "memory": round(random.uniform(25, 55), 2),
                    "bandwidth": round(random.uniform(200, 900), 2),
                    "latency": round(random.uniform(1, 10), 2)
                }
                self.nodes.append(node)
                self.node_counter += 1
    
    def _generate_links(self):
        """Generate network links based on topology hierarchy"""
        # Separate nodes by layer
        core_nodes = [n for n in self.nodes if n["type"] == "core"]
        backbone_nodes = [n for n in self.nodes if n["type"] == "backbone"]
        access_nodes = [n for n in self.nodes if n["type"] == "access"]
        mobile_nodes = [n for n in self.nodes if n["type"] == "mobile"]
        
        if not core_nodes or not backbone_nodes:
            return
        
        # Core layer: Full mesh
        for i, n1 in enumerate(core_nodes):
            for n2 in core_nodes[i+1:]:
                self.links.append({
                    "source": n1["id"],
                    "target": n2["id"],
                    "bandwidth": 10000,
                    "latency": 1,
                    "status": "active"
                })
        
        # Core to Backbone: Each backbone connects to 1-2 core nodes
        for bb in backbone_nodes:
            num_connections = random.randint(1, min(2, len(core_nodes)))
            cores = random.sample(core_nodes, num_connections)
            for core in cores:
                self.links.append({
                    "source": core["id"],
                    "target": bb["id"],
                    "bandwidth": 1000,
                    "latency": 5,
                    "status": "active"
                })
        
        # Backbone to Access: Each access connects to 1 backbone
        if access_nodes:
            for acc in access_nodes:
                bb = random.choice(backbone_nodes)
                self.links.append({
                    "source": bb["id"],
                    "target": acc["id"],
                    "bandwidth": 100,
                    "latency": 10,
                    "status": "active"
                })
        
        # Mobile to Backbone: Mobile nodes connect to backbone
        if mobile_nodes:
            for mob in mobile_nodes:
                bb = random.choice(backbone_nodes)
                self.links.append({
                    "source": bb["id"],
                    "target": mob["id"],
                    "bandwidth": 500,
                    "latency": 8,
                    "status": "active"
                })
        
        # Add some redundant links for resilience
        if access_nodes:
            self._add_redundant_links(backbone_nodes, access_nodes)
    
    def _add_redundant_links(self, backbone_nodes: List[Dict], access_nodes: List[Dict]):
        """Add redundant links for network resilience"""
        # Add 10% redundant links
        num_redundant = max(1, len(access_nodes) // 10)
        
        for _ in range(num_redundant):
            acc = random.choice(access_nodes)
            # Find a different backbone than primary
            existing_targets = [l["target"] for l in self.links if l["source"] == acc["id"]]
            available_bb = [bb for bb in backbone_nodes if bb["id"] not in existing_targets]
            
            if available_bb:
                bb = random.choice(available_bb)
                self.links.append({
                    "source": bb["id"],
                    "target": acc["id"],
                    "bandwidth": 100,
                    "latency": 12,
                    "status": "backup"
                })
    
    def save(self, filename: str):
        """Save topology to JSON file"""
        data = {
            "nodes": self.nodes,
            "links": self.links,
            "metadata": {
                "total_nodes": len(self.nodes),
                "total_links": len(self.links),
                "layers": {
                    "core": len([n for n in self.nodes if n["type"] == "core"]),
                    "backbone": len([n for n in self.nodes if n["type"] == "backbone"]),
                    "access": len([n for n in self.nodes if n["type"] == "access"]),
                    "mobile": len([n for n in self.nodes if n["type"] == "mobile"])
                }
            }
        }
        
        with open(filename, "w") as f:
            json.dump(data, f, indent=2)
        
        print(f"✓ Topology saved to {filename}")
        print(f"  Nodes: {len(self.nodes)}")
        print(f"  Links: {len(self.links)}")
        print(f"  Layers: {data['metadata']['layers']}")
    
    def load(self, filename: str):
        """Load topology from JSON file"""
        with open(filename) as f:
            data = json.load(f)
            self.nodes = data["nodes"]
            self.links = data["links"]
        
        print(f"✓ Topology loaded from {filename}")
        print(f"  Nodes: {len(self.nodes)}")
        print(f"  Links: {len(self.links)}")

def main():
    """Generate and save network topology"""
    topo = NetworkTopology()
    topo.generate(num_nodes=66, regions=["north", "south", "central"])
    
    output_path = Path(__file__).parent / "topology.json"
    topo.save(str(output_path))

if __name__ == "__main__":
    main()
