# Autonomous Network Solution - Detailed Design Document

## Document Information
- **Version**: 1.0
- **Date**: October 27, 2025
- **Purpose**: Implementation-level design specifications
- **Based on**: Functional_Specification_Refined.md v2.0

---

## 1. System Architecture Design

### 1.1 Component Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Docker Host (Laptop)                         │
│                    16GB RAM, 8 CPU cores, 100GB SSD                 │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌────────────────────────────────────────────────────────────┐    │
│  │  Frontend Network (172.20.0.0/24)                           │    │
│  │  ┌──────────────┐                                           │    │
│  │  │  Dashboard   │  React:3000                               │    │
│  │  │  nginx       │  Serves static files + reverse proxy     │    │
│  │  └──────┬───────┘                                           │    │
│  └─────────┼──────────────────────────────────────────────────┘    │
│            │                                                         │
│  ┌─────────▼──────────────────────────────────────────────────┐    │
│  │  Application Network (172.20.1.0/24)                        │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │    │
│  │  │  API Gateway │  │  AI Agents   │  │  Fault Inj   │     │    │
│  │  │  FastAPI:8000│  │  Python      │  │  Flask:5000  │     │    │
│  │  └──────┬───────┘  └──────┬───────┘  └──────────────┘     │    │
│  └─────────┼──────────────────┼──────────────────────────────┘    │
│            │                  │                                     │
│  ┌─────────▼──────────────────▼──────────────────────────────┐    │
│  │  Processing Network (172.20.2.0/24)                        │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │    │
│  │  │  Collectors  │  │  Flink       │  │  Correlation │     │    │
│  │  │  Python      │  │  Stream Proc │  │  Engine      │     │    │
│  │  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘     │    │
│  └─────────┼──────────────────┼──────────────────┼──────────┘    │
│            │                  │                  │                 │
│  ┌─────────▼──────────────────▼──────────────────▼──────────┐    │
│  │  Data Network (172.20.3.0/24)                             │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │    │
│  │  │  InfluxDB    │  │  Neo4j       │  │  Redis       │    │    │
│  │  │  :8086       │  │  :7687       │  │  :6379       │    │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘    │    │
│  └────────────────────────────────────────────────────────────┘    │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────┐     │
│  │  Management Network (172.20.20.0/24)                      │     │
│  │  ┌────────────────────────────────────────────────────┐  │     │
│  │  │  Containerlab Network Emulation                    │  │     │
│  │  │  - 50-75 network devices (cEOS, vMX, Alpine)       │  │     │
│  │  │  - Management IPs: 172.20.20.11-172.20.20.150      │  │     │
│  │  │  - Data plane: 10.0.0.0/8                          │  │     │
│  │  └────────────────────────────────────────────────────┘  │     │
│  └──────────────────────────────────────────────────────────┘     │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 1.2 Network Design

**Docker Networks**:
```yaml
networks:
  frontend:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/24
  
  application:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.1.0/24
  
  processing:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.2.0/24
  
  data:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.3.0/24
  
  mgmt:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.20.0/24
```

### 1.3 Service Dependencies

```
Dashboard → API Gateway → {AI Agents, Collectors, Correlation Engine}
                       → {InfluxDB, Neo4j, Redis}

AI Agents → API Gateway → {InfluxDB, Neo4j, Redis}
         → Correlation Engine

Collectors → Kafka → Flink → {InfluxDB, Neo4j}

Fault Injector → Containerlab (via SSH/API)

Correlation Engine → Neo4j (topology)
                  → InfluxDB (metrics)
                  → Redis (cache)
```

---

## 2. Network Emulation Design

### 2.1 Containerlab Topology Structure

**File**: `topology/network-topology.yml`

```yaml
name: autonomous-network-demo

mgmt:
  network: mgmt
  ipv4_subnet: 172.20.20.0/24

topology:
  kinds:
    cisco_csr1000v:
      image: csr1000v:17.3.1
      startup-config: configs/csr-base.cfg
    
    linux:
      image: alpine:latest
  
  nodes:
    # ============ REGION 1: NORTH ============
    
    # Core Layer (3 nodes)
    core-r1-north:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.11
      startup-config: configs/core-r1-north.cfg
      labels:
        layer: core
        region: north
        role: core-router
    
    core-r2-north:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.12
      startup-config: configs/core-r2-north.cfg
      labels:
        layer: core
        region: north
        role: core-router
    
    rr-1-north:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.13
      startup-config: configs/rr-1-north.cfg
      labels:
        layer: core
        region: north
        role: route-reflector
    
    # Backbone PE Routers (5 nodes)
    pe-r1-north:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.21
      startup-config: configs/pe-r1-north.cfg
      labels:
        layer: backbone
        region: north
        role: pe-router
    
    pe-r2-north:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.22
      labels:
        layer: backbone
        region: north
        role: pe-router
    
    pe-r3-north:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.23
      labels:
        layer: backbone
        region: north
        role: pe-router
    
    # Backbone P Routers (2 nodes)
    p-r1-north:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.31
      labels:
        layer: backbone
        region: north
        role: p-router
    
    p-r2-north:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.32
      labels:
        layer: backbone
        region: north
        role: p-router
    
    # Access Aggregation (8 nodes - using Alpine for lightweight)
    agg-sw1-north:
      kind: linux
      mgmt_ipv4: 172.20.20.41
      exec:
        - ip link add br0 type bridge
        - ip link set br0 up
      labels:
        layer: access
        region: north
        role: aggregation
    
    agg-sw2-north:
      kind: linux
      mgmt_ipv4: 172.20.20.42
      labels:
        layer: access
        region: north
        role: aggregation
    
    # ... (agg-sw3 through agg-sw8)
    
    # Mobile Base Stations (3 nodes)
    bs-1-north:
      kind: linux
      mgmt_ipv4: 172.20.20.51
      exec:
        - apk add --no-cache iperf3 hping3
      labels:
        layer: mobile
        region: north
        role: base-station
    
    bs-2-north:
      kind: linux
      mgmt_ipv4: 172.20.20.52
      labels:
        layer: mobile
        region: north
        role: base-station
    
    # ============ REGION 2: SOUTH ============
    
    # Core Layer (2 nodes)
    core-r1-south:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.61
      labels:
        layer: core
        region: south
        role: core-router
    
    core-r2-south:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.62
      labels:
        layer: core
        region: south
        role: core-router
    
    # Backbone PE Routers (4 nodes)
    pe-r1-south:
      kind: cisco_csr1000v
      mgmt_ipv4: 172.20.20.71
      labels:
        layer: backbone
        region: south
        role: pe-router
    
    # ... (additional south region nodes)
    
    # ============ MOBILE CORE ============
    
    mme-1:
      kind: linux
      mgmt_ipv4: 172.20.20.101
      labels:
        layer: mobile-core
        region: central
        role: mme
    
    sgw-pgw-1:
      kind: linux
      mgmt_ipv4: 172.20.20.102
      labels:
        layer: mobile-core
        region: central
        role: gateway
  
  links:
    # Core interconnections
    - endpoints: ["core-r1-north:eth1", "core-r2-north:eth1"]
      labels:
        type: core-link
        capacity: 100G
    
    - endpoints: ["core-r1-north:eth2", "rr-1-north:eth1"]
      labels:
        type: core-link
        capacity: 40G
    
    # Core to PE
    - endpoints: ["core-r1-north:eth3", "pe-r1-north:eth1"]
      labels:
        type: backbone-link
        capacity: 40G
    
    - endpoints: ["core-r1-north:eth4", "pe-r2-north:eth1"]
      labels:
        type: backbone-link
        capacity: 40G
    
    # PE to P
    - endpoints: ["pe-r1-north:eth2", "p-r1-north:eth1"]
      labels:
        type: backbone-link
        capacity: 10G
    
    # P to Aggregation
    - endpoints: ["p-r1-north:eth2", "agg-sw1-north:eth1"]
      labels:
        type: access-link
        capacity: 10G
    
    # Aggregation to Base Stations
    - endpoints: ["agg-sw1-north:eth2", "bs-1-north:eth1"]
      labels:
        type: backhaul-link
        capacity: 1G
    
    # Inter-region links
    - endpoints: ["core-r1-north:eth5", "core-r1-south:eth1"]
      labels:
        type: inter-region-link
        capacity: 100G
    
    # Mobile core connections
    - endpoints: ["pe-r1-north:eth3", "mme-1:eth1"]
      labels:
        type: mobile-core-link
        capacity: 10G
    
    # ... (additional links to reach 100+ total links)
```

### 2.2 Device Configuration Templates

**File**: `configs/csr-base.cfg`

```cisco
! Base configuration for all CSR1000v routers
hostname HOSTNAME_PLACEHOLDER
!
boot-start-marker
boot-end-marker
!
no aaa new-model
!
ip domain name demo.local
!
interface GigabitEthernet1
 description Management Interface
 ip address dhcp
 no shutdown
!
! Enable SNMP
snmp-server community public RO
snmp-server community private RW
snmp-server location Demo-Lab
snmp-server contact admin@demo.local
!
! Enable NetFlow
ip flow-export version 9
ip flow-export destination 172.20.2.10 2055
!
! Enable syslog
logging host 172.20.2.11
logging trap informational
!
! Enable SSH
ip ssh version 2
line vty 0 4
 login local
 transport input ssh
!
username admin privilege 15 secret admin123
!
end
```

**File**: `configs/core-r1-north.cfg`

```cisco
hostname core-r1-north
!
! Loopback for BGP/OSPF
interface Loopback0
 ip address 10.255.0.1 255.255.255.255
 ip ospf 1 area 0
!
! Core interconnect
interface GigabitEthernet2
 description Link to core-r2-north
 ip address 10.0.1.1 255.255.255.252
 ip ospf 1 area 0
 ip ospf network point-to-point
 no shutdown
!
! Link to RR
interface GigabitEthernet3
 description Link to rr-1-north
 ip address 10.0.1.5 255.255.255.252
 ip ospf 1 area 0
 no shutdown
!
! Link to PE
interface GigabitEthernet4
 description Link to pe-r1-north
 ip address 10.0.2.1 255.255.255.252
 ip ospf 1 area 0
 mpls ip
 no shutdown
!
! OSPF configuration
router ospf 1
 router-id 10.255.0.1
 passive-interface Loopback0
!
! BGP configuration
router bgp 65000
 bgp router-id 10.255.0.1
 bgp log-neighbor-changes
 neighbor 10.255.0.13 remote-as 65000
 neighbor 10.255.0.13 update-source Loopback0
 !
 address-family ipv4
  neighbor 10.255.0.13 activate
  neighbor 10.255.0.13 route-reflector-client
 exit-address-family
 !
 address-family vpnv4
  neighbor 10.255.0.13 activate
  neighbor 10.255.0.13 send-community extended
 exit-address-family
!
! MPLS configuration
mpls ldp router-id Loopback0 force
mpls label protocol ldp
!
end
```

### 2.3 Traffic Generation Scripts

**File**: `scripts/traffic-generator.py`

```python
#!/usr/bin/env python3
"""
Traffic generator for network emulation
Generates realistic traffic patterns across the network
"""

import subprocess
import time
import random
import threading
from typing import List, Dict

class TrafficGenerator:
    def __init__(self, topology_file: str):
        self.topology = self.load_topology(topology_file)
        self.active_flows = []
    
    def load_topology(self, file: str) -> Dict:
        """Load topology from Containerlab"""
        # Parse topology.yml to get node list
        import yaml
        with open(file, 'r') as f:
            return yaml.safe_load(f)
    
    def generate_baseline_traffic(self, duration: int = 3600):
        """Generate baseline traffic (40-60% utilization)"""
        print(f"Generating baseline traffic for {duration} seconds...")
        
        # Get all access nodes
        access_nodes = [
            node for node, config in self.topology['topology']['nodes'].items()
            if config.get('labels', {}).get('layer') == 'access'
        ]
        
        # Start iperf3 servers on aggregation nodes
        for node in access_nodes[:5]:  # Use 5 as servers
            self.start_iperf_server(node)
        
        # Start iperf3 clients from other nodes
        for client in access_nodes[5:]:
            server = random.choice(access_nodes[:5])
            bandwidth = random.randint(100, 500)  # Mbps
            self.start_iperf_client(client, server, bandwidth)
        
        time.sleep(duration)
    
    def start_iperf_server(self, node: str):
        """Start iperf3 server on node"""
        cmd = f"docker exec clab-autonomous-network-demo-{node} iperf3 -s -D"
        subprocess.run(cmd, shell=True)
    
    def start_iperf_client(self, client: str, server: str, bandwidth: int):
        """Start iperf3 client"""
        server_ip = self.get_node_ip(server)
        cmd = f"docker exec clab-autonomous-network-demo-{client} " \
              f"iperf3 -c {server_ip} -b {bandwidth}M -t 3600 &"
        subprocess.Popen(cmd, shell=True)
    
    def generate_burst_traffic(self, node: str, duration: int = 30):
        """Generate burst traffic (90% utilization)"""
        print(f"Generating burst traffic on {node} for {duration}s...")
        # Implementation for burst traffic
        pass
    
    def simulate_application_traffic(self):
        """Simulate different application types"""
        # Web traffic (HTTP)
        self.generate_http_traffic()
        
        # Video streaming
        self.generate_video_traffic()
        
        # VoIP
        self.generate_voip_traffic()
    
    def generate_http_traffic(self):
        """Simulate HTTP traffic patterns"""
        # Use curl or wget to generate HTTP requests
        pass
    
    def generate_video_traffic(self):
        """Simulate video streaming (constant bitrate)"""
        # Use iperf3 with specific bandwidth
        pass
    
    def generate_voip_traffic(self):
        """Simulate VoIP traffic (low bandwidth, low latency)"""
        # Use hping3 for small packets
        pass
    
    def get_node_ip(self, node: str) -> str:
        """Get node IP address"""
        # Query containerlab for node IP
        cmd = f"docker inspect clab-autonomous-network-demo-{node} " \
              f"--format '{{{{.NetworkSettings.Networks.mgmt.IPAddress}}}}'"
        result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
        return result.stdout.strip()

if __name__ == "__main__":
    generator = TrafficGenerator('topology/network-topology.yml')
    generator.generate_baseline_traffic(duration=3600)
```


---

## 3. Data Collection System Design

### 3.1 Collector Architecture

**File**: `collectors/snmp_collector.py`

```python
#!/usr/bin/env python3
"""
SNMP Collector for network devices
Collects metrics via SNMP and publishes to Kafka
"""

from pysnmp.hlapi import *
import json
import time
from kafka import KafkaProducer
from typing import Dict, List
import logging

class SNMPCollector:
    def __init__(self, kafka_broker: str = 'kafka:9092'):
        self.producer = KafkaProducer(
            bootstrap_servers=[kafka_broker],
            value_serializer=lambda v: json.dumps(v).encode('utf-8')
        )
        self.logger = logging.getLogger(__name__)
        
        # SNMP OIDs to collect
        self.oids = {
            'sysUpTime': '1.3.6.1.2.1.1.3.0',
            'ifInOctets': '1.3.6.1.2.1.2.2.1.10',
            'ifOutOctets': '1.3.6.1.2.1.2.2.1.16',
            'ifInErrors': '1.3.6.1.2.1.2.2.1.14',
            'ifOutErrors': '1.3.6.1.2.1.2.2.1.20',
            'ifOperStatus': '1.3.6.1.2.1.2.2.1.8',
            'cpuUtilization': '1.3.6.1.4.1.9.9.109.1.1.1.1.7',  # Cisco
            'memoryUtilization': '1.3.6.1.4.1.9.9.48.1.1.1.5'   # Cisco
        }
    
    def collect_device(self, device: Dict) -> List[Dict]:
        """Collect metrics from a single device"""
        metrics = []
        
        for metric_name, oid in self.oids.items():
            try:
                value = self.snmp_get(
                    device['ip'],
                    device.get('community', 'public'),
                    oid
                )
                
                metric = {
                    'timestamp': time.time(),
                    'source': {
                        'node_id': device['id'],
                        'node_name': device['name'],
                        'ip': device['ip'],
                        'layer': device.get('layer'),
                        'region': device.get('region')
                    },
                    'metric': {
                        'type': metric_name,
                        'value': value,
                        'unit': self.get_unit(metric_name)
                    }
                }
                metrics.append(metric)
                
            except Exception as e:
                self.logger.error(f"Error collecting {metric_name} from {device['name']}: {e}")
        
        return metrics
    
    def snmp_get(self, host: str, community: str, oid: str):
        """Perform SNMP GET"""
        iterator = getCmd(
            SnmpEngine(),
            CommunityData(community),
            UdpTransportTarget((host, 161)),
            ContextData(),
            ObjectType(ObjectIdentity(oid))
        )
        
        errorIndication, errorStatus, errorIndex, varBinds = next(iterator)
        
        if errorIndication:
            raise Exception(errorIndication)
        elif errorStatus:
            raise Exception(f'{errorStatus.prettyPrint()} at {errorIndex}')
        else:
            for varBind in varBinds:
                return int(varBind[1])
    
    def get_unit(self, metric_name: str) -> str:
        """Get unit for metric"""
        units = {
            'ifInOctets': 'bytes',
            'ifOutOctets': 'bytes',
            'ifInErrors': 'count',
            'ifOutErrors': 'count',
            'cpuUtilization': 'percent',
            'memoryUtilization': 'percent'
        }
        return units.get(metric_name, 'unknown')
    
    def publish_metrics(self, metrics: List[Dict]):
        """Publish metrics to Kafka"""
        for metric in metrics:
            self.producer.send('network-metrics', value=metric)
        self.producer.flush()
    
    def run(self, devices: List[Dict], interval: int = 60):
        """Main collection loop"""
        self.logger.info(f"Starting SNMP collector for {len(devices)} devices")
        
        while True:
            for device in devices:
                try:
                    metrics = self.collect_device(device)
                    self.publish_metrics(metrics)
                    self.logger.debug(f"Collected {len(metrics)} metrics from {device['name']}")
                except Exception as e:
                    self.logger.error(f"Error collecting from {device['name']}: {e}")
            
            time.sleep(interval)

# Device list loader
def load_devices_from_containerlab() -> List[Dict]:
    """Load device list from Containerlab topology"""
    import subprocess
    import yaml
    
    # Get containerlab topology
    result = subprocess.run(
        ['containerlab', 'inspect', '-t', 'topology/network-topology.yml', '--format', 'json'],
        capture_output=True,
        text=True
    )
    
    topology = json.loads(result.stdout)
    devices = []
    
    for node_name, node_info in topology['containers'].items():
        if 'csr' in node_name or 'router' in node_name:
            devices.append({
                'id': node_name,
                'name': node_name,
                'ip': node_info['mgmt_ipv4'],
                'layer': node_info.get('labels', {}).get('layer'),
                'region': node_info.get('labels', {}).get('region')
            })
    
    return devices

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    devices = load_devices_from_containerlab()
    collector = SNMPCollector()
    collector.run(devices, interval=60)
```

### 3.2 Syslog Collector

**File**: `collectors/syslog_collector.py`

```python
#!/usr/bin/env python3
"""
Syslog collector for network events
Receives syslog messages and publishes to Kafka
"""

import socketserver
import json
import re
from kafka import KafkaProducer
from datetime import datetime
import logging

class SyslogHandler(socketserver.BaseRequestHandler):
    """Handle incoming syslog messages"""
    
    # Syslog severity levels
    SEVERITY = {
        0: 'emergency',
        1: 'alert',
        2: 'critical',
        3: 'error',
        4: 'warning',
        5: 'notice',
        6: 'informational',
        7: 'debug'
    }
    
    # Cisco syslog patterns
    PATTERNS = {
        'interface_down': r'%LINK-3-UPDOWN: Interface ([\w/]+), changed state to down',
        'interface_up': r'%LINK-3-UPDOWN: Interface ([\w/]+), changed state to up',
        'bgp_down': r'%BGP-5-ADJCHANGE: neighbor ([\d.]+) Down',
        'bgp_up': r'%BGP-5-ADJCHANGE: neighbor ([\d.]+) Up',
        'ospf_down': r'%OSPF-5-ADJCHG: Process \d+, Nbr ([\d.]+) on ([\w/]+) from FULL to DOWN',
        'cpu_high': r'%SYS-1-CPUHOG: Task is running for \((\d+)\)msecs',
    }
    
    def __init__(self, *args, **kwargs):
        self.producer = KafkaProducer(
            bootstrap_servers=['kafka:9092'],
            value_serializer=lambda v: json.dumps(v).encode('utf-8')
        )
        super().__init__(*args, **kwargs)
    
    def handle(self):
        """Process incoming syslog message"""
        data = self.request[0].strip().decode('utf-8')
        
        # Parse syslog message
        event = self.parse_syslog(data)
        
        if event:
            # Publish to Kafka
            self.producer.send('network-events', value=event)
            logging.info(f"Event: {event['event_type']} from {event['source']['node_name']}")
    
    def parse_syslog(self, message: str) -> dict:
        """Parse syslog message into structured event"""
        
        # Extract priority
        priority_match = re.match(r'<(\d+)>', message)
        if priority_match:
            priority = int(priority_match.group(1))
            facility = priority >> 3
            severity = priority & 0x07
            message = message[priority_match.end():]
        else:
            severity = 6  # Default to informational
        
        # Extract timestamp and hostname
        parts = message.split(None, 3)
        if len(parts) >= 4:
            timestamp_str = f"{parts[0]} {parts[1]}"
            hostname = parts[2]
            log_message = parts[3]
        else:
            timestamp_str = datetime.now().isoformat()
            hostname = 'unknown'
            log_message = message
        
        # Classify event type
        event_type, details = self.classify_event(log_message)
        
        return {
            'timestamp': datetime.now().isoformat(),
            'source': {
                'node_name': hostname,
                'node_id': hostname
            },
            'event_type': event_type,
            'severity': self.SEVERITY.get(severity, 'unknown'),
            'message': log_message,
            'details': details
        }
    
    def classify_event(self, message: str) -> tuple:
        """Classify event type from message"""
        for event_type, pattern in self.PATTERNS.items():
            match = re.search(pattern, message)
            if match:
                return event_type, {'matched_groups': match.groups()}
        
        return 'unknown', {}

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    
    # Start UDP syslog server on port 514
    server = socketserver.UDPServer(('0.0.0.0', 514), SyslogHandler)
    logging.info("Syslog collector started on port 514")
    server.serve_forever()
```

### 3.3 NetFlow Collector

**File**: `collectors/netflow_collector.py`

```python
#!/usr/bin/env python3
"""
NetFlow v9 collector
Collects flow data and publishes to Kafka
"""

import socket
import struct
import json
from kafka import KafkaProducer
from datetime import datetime
import logging

class NetFlowCollector:
    def __init__(self, port: int = 2055):
        self.port = port
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.sock.bind(('0.0.0.0', port))
        
        self.producer = KafkaProducer(
            bootstrap_servers=['kafka:9092'],
            value_serializer=lambda v: json.dumps(v).encode('utf-8')
        )
        
        self.templates = {}  # Store NetFlow v9 templates
        self.logger = logging.getLogger(__name__)
    
    def run(self):
        """Main collection loop"""
        self.logger.info(f"NetFlow collector started on port {self.port}")
        
        while True:
            data, addr = self.sock.recvfrom(65535)
            self.process_packet(data, addr[0])
    
    def process_packet(self, data: bytes, source_ip: str):
        """Process NetFlow packet"""
        # Parse NetFlow v9 header
        version, count, sys_uptime, unix_secs, sequence, source_id = \
            struct.unpack('!HHIIIH', data[:20])
        
        if version != 9:
            self.logger.warning(f"Unsupported NetFlow version: {version}")
            return
        
        offset = 20
        for _ in range(count):
            flowset_id, length = struct.unpack('!HH', data[offset:offset+4])
            
            if flowset_id == 0:
                # Template FlowSet
                self.parse_template(data[offset:offset+length], source_id)
            elif flowset_id > 255:
                # Data FlowSet
                flows = self.parse_data_flowset(
                    data[offset:offset+length],
                    flowset_id,
                    source_id
                )
                self.publish_flows(flows, source_ip)
            
            offset += length
    
    def parse_template(self, data: bytes, source_id: int):
        """Parse template flowset"""
        # Implementation for template parsing
        pass
    
    def parse_data_flowset(self, data: bytes, template_id: int, source_id: int) -> list:
        """Parse data flowset using template"""
        flows = []
        
        # Simplified flow parsing
        # In production, use template to parse fields
        flow = {
            'timestamp': datetime.now().isoformat(),
            'source_ip': '0.0.0.0',  # Parse from data
            'dest_ip': '0.0.0.0',    # Parse from data
            'bytes': 0,               # Parse from data
            'packets': 0,             # Parse from data
            'protocol': 0             # Parse from data
        }
        flows.append(flow)
        
        return flows
    
    def publish_flows(self, flows: list, source_ip: str):
        """Publish flows to Kafka"""
        for flow in flows:
            flow['collector_ip'] = source_ip
            self.producer.send('network-flows', value=flow)

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    collector = NetFlowCollector()
    collector.run()
```

### 3.4 Data Normalization Service

**File**: `processing/normalizer.py`

```python
#!/usr/bin/env python3
"""
Data normalization service
Consumes raw data from Kafka, normalizes, and republishes
"""

from kafka import KafkaConsumer, KafkaProducer
import json
from datetime import datetime
import logging

class DataNormalizer:
    def __init__(self):
        self.consumer = KafkaConsumer(
            'network-metrics',
            'network-events',
            'network-flows',
            bootstrap_servers=['kafka:9092'],
            value_deserializer=lambda m: json.loads(m.decode('utf-8')),
            group_id='normalizer-group'
        )
        
        self.producer = KafkaProducer(
            bootstrap_servers=['kafka:9092'],
            value_serializer=lambda v: json.dumps(v).encode('utf-8')
        )
        
        self.logger = logging.getLogger(__name__)
    
    def run(self):
        """Main normalization loop"""
        self.logger.info("Data normalizer started")
        
        for message in self.consumer:
            try:
                normalized = self.normalize(message.value, message.topic)
                self.producer.send('normalized-data', value=normalized)
            except Exception as e:
                self.logger.error(f"Normalization error: {e}")
    
    def normalize(self, data: dict, topic: str) -> dict:
        """Normalize data to common schema"""
        
        # Ensure timestamp is ISO format
        if 'timestamp' in data:
            if isinstance(data['timestamp'], (int, float)):
                data['timestamp'] = datetime.fromtimestamp(data['timestamp']).isoformat()
        else:
            data['timestamp'] = datetime.now().isoformat()
        
        # Ensure source information
        if 'source' not in data:
            data['source'] = {'node_id': 'unknown', 'node_name': 'unknown'}
        
        # Add data type
        data['data_type'] = topic
        
        # Normalize metric values
        if 'metric' in data:
            data['metric'] = self.normalize_metric(data['metric'])
        
        # Add metadata
        data['metadata'] = {
            'normalized_at': datetime.now().isoformat(),
            'normalizer_version': '1.0'
        }
        
        return data
    
    def normalize_metric(self, metric: dict) -> dict:
        """Normalize metric values and units"""
        
        # Convert bytes to appropriate unit
        if metric.get('unit') == 'bytes' and metric.get('value', 0) > 1000000:
            metric['value'] = metric['value'] / 1000000
            metric['unit'] = 'MB'
        
        # Ensure value is numeric
        if 'value' in metric:
            try:
                metric['value'] = float(metric['value'])
            except (ValueError, TypeError):
                metric['value'] = 0.0
        
        return metric

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    normalizer = DataNormalizer()
    normalizer.run()
```


---

## 4. AI/ML System Design

### 4.1 Model Training Pipeline

**File**: `ml/train_models.py`

```python
#!/usr/bin/env python3
"""
Train AI/ML models for anomaly detection and classification
Models are pre-trained and saved for demo use
"""

import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
import pickle
import logging

class ModelTrainer:
    def __init__(self, data_path: str):
        self.data_path = data_path
        self.logger = logging.getLogger(__name__)
    
    def train_anomaly_detector(self):
        """Train Isolation Forest for anomaly detection"""
        self.logger.info("Training anomaly detection model...")
        
        # Load training data
        df = pd.read_csv(f'{self.data_path}/metrics_training.csv')
        
        # Feature engineering
        features = [
            'cpu_utilization', 'memory_utilization', 'interface_utilization',
            'packet_loss_rate', 'latency_ms', 'error_rate',
            'bgp_session_count', 'route_count', 'hour_of_day',
            'day_of_week', 'traffic_rate_change', 'queue_depth'
        ]
        
        X = df[features]
        
        # Train model
        model = IsolationForest(
            contamination=0.1,  # 10% anomalies expected
            random_state=42,
            n_estimators=100
        )
        model.fit(X)
        
        # Evaluate on test set
        X_test = pd.read_csv(f'{self.data_path}/metrics_test.csv')[features]
        y_test = pd.read_csv(f'{self.data_path}/metrics_test.csv')['is_anomaly']
        
        predictions = model.predict(X_test)
        predictions = [1 if p == -1 else 0 for p in predictions]  # Convert to binary
        
        accuracy = accuracy_score(y_test, predictions)
        self.logger.info(f"Anomaly detection accuracy: {accuracy:.2%}")
        
        # Save model
        with open('models/anomaly_detector.pkl', 'wb') as f:
            pickle.dump(model, f)
        
        self.logger.info("Anomaly detection model saved")
        
        return model
    
    def train_alarm_classifier(self):
        """Train Random Forest for alarm classification"""
        self.logger.info("Training alarm classification model...")
        
        # Load training data
        df = pd.read_csv(f'{self.data_path}/alarms_training.csv')
        
        # Features
        features = [
            'alarm_type_encoded', 'severity_encoded', 'source_type_encoded',
            'hour_of_day', 'correlated_alarm_count', 'maintenance_window',
            'historical_recurrence', 'topology_position', 'affected_service_count',
            'duration_seconds', 'neighbor_alarm_count'
        ]
        
        X = df[features]
        y = df['is_real_fault']  # 1 = real fault, 0 = false positive
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )
        
        # Train model
        model = RandomForestClassifier(
            n_estimators=100,
            max_depth=10,
            random_state=42
        )
        model.fit(X_train, y_train)
        
        # Evaluate
        y_pred = model.predict(X_test)
        
        accuracy = accuracy_score(y_test, y_pred)
        precision = precision_score(y_test, y_pred)
        recall = recall_score(y_test, y_pred)
        f1 = f1_score(y_test, y_pred)
        
        self.logger.info(f"Alarm classifier metrics:")
        self.logger.info(f"  Accuracy: {accuracy:.2%}")
        self.logger.info(f"  Precision: {precision:.2%}")
        self.logger.info(f"  Recall: {recall:.2%}")
        self.logger.info(f"  F1 Score: {f1:.2f}")
        
        # Save model
        with open('models/alarm_classifier.pkl', 'wb') as f:
            pickle.dump(model, f)
        
        # Save feature encoders
        encoders = {
            'alarm_type': df['alarm_type'].unique().tolist(),
            'severity': df['severity'].unique().tolist(),
            'source_type': df['source_type'].unique().tolist()
        }
        with open('models/encoders.pkl', 'wb') as f:
            pickle.dump(encoders, f)
        
        self.logger.info("Alarm classifier model saved")
        
        return model
    
    def generate_synthetic_data(self):
        """Generate synthetic training data"""
        self.logger.info("Generating synthetic training data...")
        
        # Generate metrics data
        n_samples = 10000
        
        # Normal operation (90%)
        normal_samples = int(n_samples * 0.9)
        normal_data = {
            'cpu_utilization': np.random.normal(45, 10, normal_samples),
            'memory_utilization': np.random.normal(60, 15, normal_samples),
            'interface_utilization': np.random.normal(55, 12, normal_samples),
            'packet_loss_rate': np.random.exponential(0.01, normal_samples),
            'latency_ms': np.random.normal(10, 3, normal_samples),
            'error_rate': np.random.exponential(0.5, normal_samples),
            'is_anomaly': [0] * normal_samples
        }
        
        # Anomalies (10%)
        anomaly_samples = n_samples - normal_samples
        anomaly_data = {
            'cpu_utilization': np.random.normal(85, 5, anomaly_samples),
            'memory_utilization': np.random.normal(90, 5, anomaly_samples),
            'interface_utilization': np.random.normal(92, 3, anomaly_samples),
            'packet_loss_rate': np.random.exponential(1.0, anomaly_samples),
            'latency_ms': np.random.normal(50, 10, anomaly_samples),
            'error_rate': np.random.exponential(5.0, anomaly_samples),
            'is_anomaly': [1] * anomaly_samples
        }
        
        # Combine and save
        df_normal = pd.DataFrame(normal_data)
        df_anomaly = pd.DataFrame(anomaly_data)
        df = pd.concat([df_normal, df_anomaly]).sample(frac=1).reset_index(drop=True)
        
        # Add additional features
        df['bgp_session_count'] = np.random.randint(5, 20, n_samples)
        df['route_count'] = np.random.randint(1000, 5000, n_samples)
        df['hour_of_day'] = np.random.randint(0, 24, n_samples)
        df['day_of_week'] = np.random.randint(0, 7, n_samples)
        df['traffic_rate_change'] = np.random.normal(0, 10, n_samples)
        df['queue_depth'] = np.random.exponential(100, n_samples)
        
        # Split and save
        train_df = df.sample(frac=0.8, random_state=42)
        test_df = df.drop(train_df.index)
        
        train_df.to_csv(f'{self.data_path}/metrics_training.csv', index=False)
        test_df.to_csv(f'{self.data_path}/metrics_test.csv', index=False)
        
        self.logger.info(f"Generated {len(train_df)} training samples and {len(test_df)} test samples")

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    
    trainer = ModelTrainer(data_path='data')
    trainer.generate_synthetic_data()
    trainer.train_anomaly_detector()
    trainer.train_alarm_classifier()
```

### 4.2 AI Agent Implementation

**File**: `agents/master_agent.py`

```python
#!/usr/bin/env python3
"""
Master orchestration agent
Coordinates domain agents and makes final decisions
"""

import requests
import json
from typing import List, Dict
import logging
from datetime import datetime

class MasterAgent:
    def __init__(self, api_url: str = 'http://api:8000'):
        self.api_url = api_url
        self.logger = logging.getLogger(__name__)
        self.domain_agents = []
        self.pending_approvals = []
        self.risk_threshold = 0.7  # High risk threshold
    
    def register_domain_agent(self, agent):
        """Register a domain-specific agent"""
        self.domain_agents.append(agent)
        self.logger.info(f"Registered agent: {agent.name}")
    
    def process_event(self, event: Dict):
        """Process incoming event"""
        self.logger.info(f"Processing event: {event['event_type']}")
        
        # Collect recommendations from domain agents
        recommendations = []
        for agent in self.domain_agents:
            if agent.can_handle(event):
                rec = agent.analyze(event)
                if rec:
                    recommendations.append(rec)
        
        if not recommendations:
            self.logger.info("No recommendations from agents")
            return
        
        # Prioritize recommendations
        prioritized = self.prioritize_recommendations(recommendations)
        
        # Resolve conflicts
        resolved = self.resolve_conflicts(prioritized)
        
        # Make decision
        for recommendation in resolved:
            self.decide_and_execute(recommendation)
    
    def prioritize_recommendations(self, recommendations: List[Dict]) -> List[Dict]:
        """Prioritize recommendations by impact and urgency"""
        def priority_score(rec):
            impact_weight = {
                'critical': 100,
                'major': 50,
                'minor': 10
            }
            urgency_weight = {
                'immediate': 100,
                'high': 50,
                'medium': 25,
                'low': 10
            }
            
            impact = impact_weight.get(rec.get('impact', 'minor'), 10)
            urgency = urgency_weight.get(rec.get('urgency', 'low'), 10)
            confidence = rec.get('confidence', 0.5) * 100
            
            return impact + urgency + confidence
        
        return sorted(recommendations, key=priority_score, reverse=True)
    
    def resolve_conflicts(self, recommendations: List[Dict]) -> List[Dict]:
        """Resolve conflicting recommendations"""
        resolved = []
        targets = set()
        
        for rec in recommendations:
            target = rec.get('target')
            if target not in targets:
                resolved.append(rec)
                targets.add(target)
            else:
                self.logger.warning(f"Conflict detected for target {target}, skipping")
        
        return resolved
    
    def decide_and_execute(self, recommendation: Dict):
        """Decide whether to execute or escalate"""
        risk_level = recommendation.get('risk_level', 'medium')
        risk_score = recommendation.get('risk_score', 0.5)
        
        # Decision matrix
        if risk_level == 'low':
            # Auto-execute
            self.execute_action(recommendation)
        
        elif risk_level == 'medium' and risk_score < self.risk_threshold:
            # Auto-execute with notification
            self.execute_action(recommendation)
            self.notify_operators(recommendation)
        
        else:
            # Require human approval
            self.request_approval(recommendation)
    
    def execute_action(self, recommendation: Dict):
        """Execute recommended action"""
        self.logger.info(f"Executing action: {recommendation['action_type']}")
        
        try:
            # Call API to execute action
            response = requests.post(
                f"{self.api_url}/api/v1/actions/execute",
                json=recommendation
            )
            
            if response.status_code == 200:
                result = response.json()
                self.logger.info(f"Action executed successfully: {result}")
                
                # Verify outcome
                if self.verify_action(recommendation, result):
                    self.logger.info("Action verified successful")
                else:
                    self.logger.warning("Action verification failed, initiating rollback")
                    self.rollback_action(recommendation)
            else:
                self.logger.error(f"Action execution failed: {response.text}")
        
        except Exception as e:
            self.logger.error(f"Error executing action: {e}")
    
    def request_approval(self, recommendation: Dict):
        """Request human approval for high-risk action"""
        approval_id = f"approval_{datetime.now().timestamp()}"
        
        approval_request = {
            'approval_id': approval_id,
            'recommendation': recommendation,
            'requested_at': datetime.now().isoformat(),
            'status': 'pending'
        }
        
        self.pending_approvals.append(approval_request)
        
        # Send to API for UI display
        requests.post(
            f"{self.api_url}/api/v1/approvals",
            json=approval_request
        )
        
        self.logger.info(f"Approval requested: {approval_id}")
    
    def approve_action(self, approval_id: str):
        """Human approves action"""
        for approval in self.pending_approvals:
            if approval['approval_id'] == approval_id:
                self.execute_action(approval['recommendation'])
                self.pending_approvals.remove(approval)
                return True
        return False
    
    def verify_action(self, recommendation: Dict, result: Dict) -> bool:
        """Verify action was successful"""
        # Check success criteria
        if 'success_criteria' in recommendation:
            # Query current state
            current_state = self.get_current_state(recommendation['target'])
            
            for criterion, expected_value in recommendation['success_criteria'].items():
                if current_state.get(criterion) != expected_value:
                    return False
        
        return True
    
    def rollback_action(self, recommendation: Dict):
        """Rollback failed action"""
        self.logger.info(f"Rolling back action: {recommendation['action_type']}")
        
        if 'rollback_plan' in recommendation:
            self.execute_action(recommendation['rollback_plan'])
    
    def notify_operators(self, recommendation: Dict):
        """Notify operators of action"""
        notification = {
            'type': 'action_executed',
            'action': recommendation['action_type'],
            'target': recommendation['target'],
            'timestamp': datetime.now().isoformat()
        }
        
        requests.post(
            f"{self.api_url}/api/v1/notifications",
            json=notification
        )
    
    def get_current_state(self, target: str) -> Dict:
        """Get current state of target"""
        response = requests.get(f"{self.api_url}/api/v1/topology/nodes/{target}")
        return response.json() if response.status_code == 200 else {}

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    
    master = MasterAgent()
    
    # Register domain agents
    from fixed_network_agent import FixedNetworkAgent
    from mobile_network_agent import MobileNetworkAgent
    
    master.register_domain_agent(FixedNetworkAgent())
    master.register_domain_agent(MobileNetworkAgent())
    
    # Start processing events
    # In production, this would consume from Kafka
    while True:
        # Process events
        pass
```

### 4.3 Fixed Network Agent

**File**: `agents/fixed_network_agent.py`

```python
#!/usr/bin/env python3
"""
Fixed network domain agent
Handles core, backbone, and access network issues
"""

import logging
from typing import Dict, Optional

class FixedNetworkAgent:
    def __init__(self):
        self.name = "FixedNetworkAgent"
        self.logger = logging.getLogger(__name__)
        
        # Action library
        self.actions = {
            'link_failure': self.handle_link_failure,
            'bgp_session_down': self.handle_bgp_down,
            'interface_flapping': self.handle_interface_flapping,
            'cpu_spike': self.handle_cpu_spike
        }
    
    def can_handle(self, event: Dict) -> bool:
        """Check if this agent can handle the event"""
        domain = event.get('source', {}).get('domain')
        layer = event.get('source', {}).get('layer')
        
        return domain == 'fixed' or layer in ['core', 'backbone', 'access']
    
    def analyze(self, event: Dict) -> Optional[Dict]:
        """Analyze event and generate recommendation"""
        event_type = event.get('event_type')
        
        if event_type in self.actions:
            return self.actions[event_type](event)
        
        return None
    
    def handle_link_failure(self, event: Dict) -> Dict:
        """Handle link failure event"""
        self.logger.info(f"Analyzing link failure: {event}")
        
        # Get affected link
        link_id = event.get('details', {}).get('link_id')
        
        # Check if backup path exists
        backup_available = self.check_backup_path(link_id)
        
        if backup_available:
            return {
                'action_type': 'reroute_traffic',
                'target': link_id,
                'parameters': {
                    'backup_path': backup_available
                },
                'risk_level': 'medium',
                'risk_score': 0.3,
                'confidence': 0.92,
                'impact': 'major',
                'urgency': 'high',
                'success_criteria': {
                    'link_status': 'backup_active',
                    'traffic_flowing': True
                },
                'rollback_plan': {
                    'action_type': 'revert_to_primary',
                    'target': link_id
                },
                'estimated_duration': 30  # seconds
            }
        else:
            return {
                'action_type': 'escalate',
                'target': link_id,
                'reason': 'no_backup_path_available',
                'urgency': 'critical'
            }
    
    def handle_bgp_down(self, event: Dict) -> Dict:
        """Handle BGP session down"""
        return {
            'action_type': 'clear_bgp_session',
            'target': event.get('details', {}).get('neighbor'),
            'risk_level': 'medium',
            'risk_score': 0.4,
            'confidence': 0.88,
            'impact': 'major',
            'urgency': 'high'
        }
    
    def handle_interface_flapping(self, event: Dict) -> Dict:
        """Handle interface flapping"""
        return {
            'action_type': 'interface_reset',
            'target': event.get('details', {}).get('interface'),
            'risk_level': 'low',
            'risk_score': 0.2,
            'confidence': 0.85,
            'impact': 'minor',
            'urgency': 'medium'
        }
    
    def handle_cpu_spike(self, event: Dict) -> Dict:
        """Handle CPU spike"""
        return {
            'action_type': 'failover_to_backup',
            'target': event.get('source', {}).get('node_id'),
            'risk_level': 'high',
            'risk_score': 0.6,
            'confidence': 0.80,
            'impact': 'critical',
            'urgency': 'immediate'
        }
    
    def check_backup_path(self, link_id: str) -> Optional[str]:
        """Check if backup path exists"""
        # Query topology database
        # For demo, return mock backup path
        return f"backup_path_for_{link_id}"
```


---

## 5. API Gateway Design

### 5.1 FastAPI Application Structure

**File**: `api/main.py`

```python
#!/usr/bin/env python3
"""
FastAPI application - Main API gateway
"""

from fastapi import FastAPI, WebSocket, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict
import asyncio
import json
from datetime import datetime

# Initialize FastAPI
app = FastAPI(
    title="Autonomous Network API",
    version="1.0.0",
    description="API for autonomous network management demo"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Database connections
from influxdb_client import InfluxDBClient
from neo4j import GraphDatabase
import redis

influx_client = InfluxDBClient(url="http://influxdb:8086", token="admin-token", org="demo")
neo4j_driver = GraphDatabase.driver("bolt://neo4j:7687", auth=("neo4j", "password"))
redis_client = redis.Redis(host='redis', port=6379, decode_responses=True)

# WebSocket connections
active_connections: List[WebSocket] = []

# ============ Models ============

class FaultRequest(BaseModel):
    fault_type: str
    target: str
    severity: str
    duration: int
    cascading: bool = False

class ActionApproval(BaseModel):
    approval_id: str
    approved: bool
    comment: Optional[str] = None

# ============ Topology Endpoints ============

@app.get("/api/v1/topology")
async def get_topology():
    """Get complete network topology"""
    with neo4j_driver.session() as session:
        result = session.run("""
            MATCH (n)
            OPTIONAL MATCH (n)-[r]->(m)
            RETURN n, r, m
        """)
        
        nodes = []
        links = []
        
        for record in result:
            node = record['n']
            if node:
                nodes.append({
                    'id': node['id'],
                    'name': node['name'],
                    'type': node['type'],
                    'layer': node.get('layer'),
                    'region': node.get('region'),
                    'status': node.get('status', 'up')
                })
            
            rel = record['r']
            if rel:
                links.append({
                    'id': rel.id,
                    'source': rel.start_node['id'],
                    'target': rel.end_node['id'],
                    'type': rel.type,
                    'capacity': rel.get('capacity'),
                    'status': rel.get('status', 'up')
                })
        
        return {'nodes': nodes, 'links': links}

@app.get("/api/v1/topology/nodes/{node_id}")
async def get_node(node_id: str):
    """Get node details"""
    with neo4j_driver.session() as session:
        result = session.run("""
            MATCH (n {id: $node_id})
            RETURN n
        """, node_id=node_id)
        
        record = result.single()
        if not record:
            raise HTTPException(status_code=404, detail="Node not found")
        
        node = record['n']
        return dict(node)

# ============ Metrics Endpoints ============

@app.get("/api/v1/metrics/kpis")
async def get_kpis():
    """Get current KPIs"""
    query_api = influx_client.query_api()
    
    # Query latest metrics
    queries = {
        'latency': '''
            from(bucket: "network_metrics")
            |> range(start: -5m)
            |> filter(fn: (r) => r["_measurement"] == "latency")
            |> mean()
        ''',
        'throughput': '''
            from(bucket: "network_metrics")
            |> range(start: -5m)
            |> filter(fn: (r) => r["_measurement"] == "throughput")
            |> mean()
        ''',
        'packet_loss': '''
            from(bucket: "network_metrics")
            |> range(start: -5m)
            |> filter(fn: (r) => r["_measurement"] == "packet_loss")
            |> mean()
        '''
    }
    
    kpis = {}
    for name, query in queries.items():
        result = query_api.query(query)
        if result:
            kpis[name] = result[0].records[0].get_value()
        else:
            kpis[name] = 0
    
    return kpis

@app.get("/api/v1/metrics/nodes/{node_id}")
async def get_node_metrics(node_id: str, timerange: str = "1h"):
    """Get node metrics"""
    query_api = influx_client.query_api()
    
    query = f'''
        from(bucket: "network_metrics")
        |> range(start: -{timerange})
        |> filter(fn: (r) => r["node_id"] == "{node_id}")
    '''
    
    result = query_api.query(query)
    
    metrics = []
    for table in result:
        for record in table.records:
            metrics.append({
                'timestamp': record.get_time().isoformat(),
                'metric': record.get_measurement(),
                'value': record.get_value()
            })
    
    return metrics

# ============ Alarms Endpoints ============

@app.get("/api/v1/alarms")
async def get_alarms(severity: Optional[str] = None, status: Optional[str] = None):
    """Get alarms with optional filtering"""
    # Query from Redis (real-time cache)
    alarm_keys = redis_client.keys("alarm:*")
    alarms = []
    
    for key in alarm_keys:
        alarm_data = redis_client.get(key)
        if alarm_data:
            alarm = json.loads(alarm_data)
            
            # Apply filters
            if severity and alarm.get('severity') != severity:
                continue
            if status and alarm.get('status') != status:
                continue
            
            alarms.append(alarm)
    
    return alarms

@app.get("/api/v1/alarms/{alarm_id}")
async def get_alarm(alarm_id: str):
    """Get alarm details"""
    alarm_data = redis_client.get(f"alarm:{alarm_id}")
    if not alarm_data:
        raise HTTPException(status_code=404, detail="Alarm not found")
    
    return json.loads(alarm_data)

@app.post("/api/v1/alarms/{alarm_id}/acknowledge")
async def acknowledge_alarm(alarm_id: str):
    """Acknowledge alarm"""
    alarm_data = redis_client.get(f"alarm:{alarm_id}")
    if not alarm_data:
        raise HTTPException(status_code=404, detail="Alarm not found")
    
    alarm = json.loads(alarm_data)
    alarm['status'] = 'acknowledged'
    alarm['acknowledged_at'] = datetime.now().isoformat()
    
    redis_client.set(f"alarm:{alarm_id}", json.dumps(alarm))
    
    # Broadcast update
    await broadcast_event({'type': 'alarm_updated', 'alarm': alarm})
    
    return alarm

# ============ Actions Endpoints ============

@app.post("/api/v1/actions/execute")
async def execute_action(action: Dict, background_tasks: BackgroundTasks):
    """Execute action"""
    action_id = f"action_{datetime.now().timestamp()}"
    
    # Store action
    redis_client.set(f"action:{action_id}", json.dumps(action))
    
    # Execute in background
    background_tasks.add_task(perform_action, action_id, action)
    
    return {'action_id': action_id, 'status': 'executing'}

async def perform_action(action_id: str, action: Dict):
    """Perform action execution"""
    # Simulate action execution
    await asyncio.sleep(5)
    
    # Update status
    action['status'] = 'completed'
    action['completed_at'] = datetime.now().isoformat()
    redis_client.set(f"action:{action_id}", json.dumps(action))
    
    # Broadcast completion
    await broadcast_event({'type': 'action_completed', 'action': action})

@app.post("/api/v1/actions/approve/{approval_id}")
async def approve_action(approval_id: str, approval: ActionApproval):
    """Approve pending action"""
    approval_data = redis_client.get(f"approval:{approval_id}")
    if not approval_data:
        raise HTTPException(status_code=404, detail="Approval not found")
    
    approval_req = json.loads(approval_data)
    
    if approval.approved:
        # Execute action
        await execute_action(approval_req['recommendation'], BackgroundTasks())
        approval_req['status'] = 'approved'
    else:
        approval_req['status'] = 'rejected'
    
    approval_req['decided_at'] = datetime.now().isoformat()
    approval_req['comment'] = approval.comment
    
    redis_client.set(f"approval:{approval_id}", json.dumps(approval_req))
    
    return approval_req

# ============ Fault Injection Endpoints ============

@app.post("/api/v1/faults/inject")
async def inject_fault(fault: FaultRequest):
    """Inject fault for demo"""
    fault_id = f"fault_{datetime.now().timestamp()}"
    
    fault_data = {
        'fault_id': fault_id,
        'fault_type': fault.fault_type,
        'target': fault.target,
        'severity': fault.severity,
        'duration': fault.duration,
        'cascading': fault.cascading,
        'injected_at': datetime.now().isoformat(),
        'status': 'active'
    }
    
    # Store fault
    redis_client.set(f"fault:{fault_id}", json.dumps(fault_data))
    
    # Execute fault injection
    # This would call Containerlab API or SSH to device
    
    # Broadcast event
    await broadcast_event({'type': 'fault_injected', 'fault': fault_data})
    
    return fault_data

@app.delete("/api/v1/faults/{fault_id}")
async def stop_fault(fault_id: str):
    """Stop active fault"""
    fault_data = redis_client.get(f"fault:{fault_id}")
    if not fault_data:
        raise HTTPException(status_code=404, detail="Fault not found")
    
    fault = json.loads(fault_data)
    fault['status'] = 'stopped'
    fault['stopped_at'] = datetime.now().isoformat()
    
    redis_client.set(f"fault:{fault_id}", json.dumps(fault))
    
    # Remove fault from network
    # This would call Containerlab API or SSH to device
    
    return fault

# ============ WebSocket Endpoint ============

@app.websocket("/ws/events")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket for real-time updates"""
    await websocket.accept()
    active_connections.append(websocket)
    
    try:
        while True:
            # Keep connection alive
            await asyncio.sleep(1)
    except:
        active_connections.remove(websocket)

async def broadcast_event(event: Dict):
    """Broadcast event to all connected clients"""
    for connection in active_connections:
        try:
            await connection.send_json(event)
        except:
            active_connections.remove(connection)

# ============ Health Check ============

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'services': {
            'influxdb': 'connected',
            'neo4j': 'connected',
            'redis': 'connected'
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

---

## 6. Dashboard Implementation

### 6.1 React Dashboard Structure

**File**: `dashboard/src/App.js`

```javascript
import React, { useState, useEffect } from 'react';
import TopologyView from './components/TopologyView';
import KPIPanel from './components/KPIPanel';
import AlarmPanel from './components/AlarmPanel';
import AIAgentPanel from './components/AIAgentPanel';
import FaultInjector from './components/FaultInjector';
import './App.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';
const WS_URL = API_URL.replace('http', 'ws');

function App() {
  const [topology, setTopology] = useState({ nodes: [], links: [] });
  const [kpis, setKPIs] = useState({});
  const [alarms, setAlarms] = useState([]);
  const [ws, setWs] = useState(null);

  // Initialize WebSocket connection
  useEffect(() => {
    const websocket = new WebSocket(`${WS_URL}/ws/events`);
    
    websocket.onopen = () => {
      console.log('WebSocket connected');
    };
    
    websocket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      handleWebSocketMessage(data);
    };
    
    websocket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
    
    setWs(websocket);
    
    return () => {
      websocket.close();
    };
  }, []);

  // Load initial data
  useEffect(() => {
    loadTopology();
    loadKPIs();
    loadAlarms();
    
    // Refresh KPIs every 2 seconds
    const kpiInterval = setInterval(loadKPIs, 2000);
    
    return () => clearInterval(kpiInterval);
  }, []);

  const loadTopology = async () => {
    try {
      const response = await fetch(`${API_URL}/api/v1/topology`);
      const data = await response.json();
      setTopology(data);
    } catch (error) {
      console.error('Error loading topology:', error);
    }
  };

  const loadKPIs = async () => {
    try {
      const response = await fetch(`${API_URL}/api/v1/metrics/kpis`);
      const data = await response.json();
      setKPIs(data);
    } catch (error) {
      console.error('Error loading KPIs:', error);
    }
  };

  const loadAlarms = async () => {
    try {
      const response = await fetch(`${API_URL}/api/v1/alarms`);
      const data = await response.json();
      setAlarms(data);
    } catch (error) {
      console.error('Error loading alarms:', error);
    }
  };

  const handleWebSocketMessage = (data) => {
    switch (data.type) {
      case 'topology_update':
        setTopology(data.topology);
        break;
      case 'alarm_new':
        setAlarms(prev => [data.alarm, ...prev]);
        break;
      case 'alarm_updated':
        setAlarms(prev => prev.map(a => 
          a.alarm_id === data.alarm.alarm_id ? data.alarm : a
        ));
        break;
      default:
        console.log('Unknown message type:', data.type);
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Autonomous Network Operations Dashboard</h1>
      </header>
      
      <div className="dashboard-container">
        <div className="left-panel">
          <TopologyView topology={topology} />
        </div>
        
        <div className="right-panel">
          <KPIPanel kpis={kpis} />
          <AlarmPanel alarms={alarms} />
          <AIAgentPanel />
        </div>
      </div>
      
      <FaultInjector />
    </div>
  );
}

export default App;
```

### 6.2 Topology Visualization Component

**File**: `dashboard/src/components/TopologyView.js`

```javascript
import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';

const TopologyView = ({ topology }) => {
  const svgRef = useRef();

  useEffect(() => {
    if (!topology.nodes.length) return;

    const svg = d3.select(svgRef.current);
    const width = 800;
    const height = 600;

    // Clear previous content
    svg.selectAll('*').remove();

    // Create simulation
    const simulation = d3.forceSimulation(topology.nodes)
      .force('link', d3.forceLink(topology.links).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2));

    // Create links
    const link = svg.append('g')
      .selectAll('line')
      .data(topology.links)
      .enter().append('line')
      .attr('stroke', d => d.status === 'up' ? '#999' : '#f00')
      .attr('stroke-width', 2);

    // Create nodes
    const node = svg.append('g')
      .selectAll('circle')
      .data(topology.nodes)
      .enter().append('circle')
      .attr('r', 10)
      .attr('fill', d => getNodeColor(d.status))
      .call(d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended));

    // Add labels
    const label = svg.append('g')
      .selectAll('text')
      .data(topology.nodes)
      .enter().append('text')
      .text(d => d.name)
      .attr('font-size', 10)
      .attr('dx', 12)
      .attr('dy', 4);

    // Update positions on tick
    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);

      node
        .attr('cx', d => d.x)
        .attr('cy', d => d.y);

      label
        .attr('x', d => d.x)
        .attr('y', d => d.y);
    });

    function dragstarted(event, d) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event, d) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event, d) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    function getNodeColor(status) {
      switch (status) {
        case 'up': return '#4CAF50';
        case 'degraded': return '#FFC107';
        case 'down': return '#F44336';
        default: return '#9E9E9E';
      }
    }

  }, [topology]);

  return (
    <div className="topology-view">
      <h2>Network Topology</h2>
      <svg ref={svgRef} width="800" height="600"></svg>
    </div>
  );
};

export default TopologyView;
```

---

## 7. Deployment Configuration

### 7.1 Complete Docker Compose

**File**: `docker-compose.yml`

```yaml
version: '3.8'

services:
  # Dashboard
  dashboard:
    build: ./dashboard
    ports:
      - "3000:80"
    environment:
      - REACT_APP_API_URL=http://localhost:8000
    networks:
      - frontend
    depends_on:
      - api

  # API Gateway
  api:
    build: ./api
    ports:
      - "8000:8000"
    environment:
      - INFLUXDB_URL=http://influxdb:8086
      - NEO4J_URL=bolt://neo4j:7687
      - REDIS_URL=redis://redis:6379
    volumes:
      - ./models:/app/models
    networks:
      - frontend
      - application
      - data
    depends_on:
      - influxdb
      - neo4j
      - redis

  # AI Agents
  ai-agents:
    build: ./agents
    environment:
      - API_URL=http://api:8000
    volumes:
      - ./models:/app/models
    networks:
      - application
    depends_on:
      - api

  # Collectors
  snmp-collector:
    build: ./collectors
    command: python snmp_collector.py
    environment:
      - KAFKA_BROKER=kafka:9092
    networks:
      - processing
      - mgmt
    depends_on:
      - kafka

  syslog-collector:
    build: ./collectors
    command: python syslog_collector.py
    ports:
      - "514:514/udp"
    environment:
      - KAFKA_BROKER=kafka:9092
    networks:
      - processing
      - mgmt
    depends_on:
      - kafka

  # Stream Processing
  flink-jobmanager:
    image: flink:1.17
    ports:
      - "8081:8081"
    command: jobmanager
    environment:
      - JOB_MANAGER_RPC_ADDRESS=flink-jobmanager
    networks:
      - processing

  flink-taskmanager:
    image: flink:1.17
    command: taskmanager
    environment:
      - JOB_MANAGER_RPC_ADDRESS=flink-jobmanager
    networks:
      - processing
    depends_on:
      - flink-jobmanager

  # Databases
  influxdb:
    image: influxdb:2.7
    ports:
      - "8086:8086"
    environment:
      - DOCKER_INFLUXDB_INIT_MODE=setup
      - DOCKER_INFLUXDB_INIT_USERNAME=admin
      - DOCKER_INFLUXDB_INIT_PASSWORD=admin123
      - DOCKER_INFLUXDB_INIT_ORG=demo
      - DOCKER_INFLUXDB_INIT_BUCKET=network_metrics
    volumes:
      - influxdb-data:/var/lib/influxdb2
    networks:
      - data

  neo4j:
    image: neo4j:5.12
    ports:
      - "7474:7474"
      - "7687:7687"
    environment:
      - NEO4J_AUTH=neo4j/password
      - NEO4J_dbms_memory_heap_max__size=512M
    volumes:
      - neo4j-data:/data
    networks:
      - data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    networks:
      - data

  # Message Queue
  zookeeper:
    image: confluentinc/cp-zookeeper:7.5.0
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
      ZOOKEEPER_TICK_TIME: 2000
    networks:
      - processing

  kafka:
    image: confluentinc/cp-kafka:7.5.0
    ports:
      - "9092:9092"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
    networks:
      - processing
    depends_on:
      - zookeeper

networks:
  frontend:
    driver: bridge
  application:
    driver: bridge
  processing:
    driver: bridge
  data:
    driver: bridge
  mgmt:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.20.0/24

volumes:
  influxdb-data:
  neo4j-data:
```

### 7.2 Startup Script

**File**: `start-demo.sh`

```bash
#!/bin/bash

set -e

echo "========================================="
echo "Autonomous Network Demo - Startup Script"
echo "========================================="

# Check prerequisites
echo "Checking prerequisites..."

if ! command -v docker &> /dev/null; then
    echo "Error: Docker is not installed"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "Error: Docker Compose is not installed"
    exit 1
fi

# Check system resources
TOTAL_MEM=$(free -g 2>/dev/null | awk '/^Mem:/{print $2}' || sysctl -n hw.memsize | awk '{print int($1/1024/1024/1024)}')
echo "Available memory: ${TOTAL_MEM}GB"

if [ "$TOTAL_MEM" -lt 16 ]; then
    echo "Warning: Less than 16GB RAM available. Demo may run slowly."
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Start Docker services
echo "Starting Docker services..."
docker-compose up -d

# Wait for services
echo "Waiting for services to initialize..."
sleep 30

# Check service health
echo "Checking service health..."
services=("api" "influxdb" "neo4j" "redis")
for service in "${services[@]}"; do
    if docker-compose ps | grep -q "$service.*Up"; then
        echo "✓ $service is running"
    else
        echo "✗ $service failed to start"
        exit 1
    fi
done

# Initialize databases
echo "Initializing databases..."
python3 scripts/init_databases.py

# Load pre-trained models
echo "Loading AI/ML models..."
if [ ! -d "models" ]; then
    echo "Training models (first time only)..."
    python3 ml/train_models.py
fi

# Deploy network topology
echo "Deploying network topology..."
if command -v containerlab &> /dev/null; then
    containerlab deploy -t topology/network-topology.yml
else
    echo "Warning: Containerlab not installed. Network emulation will not start."
fi

# Start traffic generation
echo "Starting baseline traffic generation..."
python3 scripts/traffic-generator.py --duration 60 &

# Display access information
echo ""
echo "========================================="
echo "Demo is ready!"
echo "========================================="
echo "Dashboard:        http://localhost:3000"
echo "API Documentation: http://localhost:8000/docs"
echo "InfluxDB:         http://localhost:8086"
echo "Neo4j Browser:    http://localhost:7474"
echo "========================================="
echo ""
echo "To stop the demo, run: ./stop-demo.sh"
```

---

## 8. Testing Procedures

### 8.1 Unit Tests

**File**: `tests/test_agents.py`

```python
import unittest
from agents.master_agent import MasterAgent
from agents.fixed_network_agent import FixedNetworkAgent

class TestAgents(unittest.TestCase):
    def setUp(self):
        self.master = MasterAgent()
        self.fixed_agent = FixedNetworkAgent()
    
    def test_link_failure_handling(self):
        event = {
            'event_type': 'link_failure',
            'source': {'domain': 'fixed', 'layer': 'backbone'},
            'details': {'link_id': 'link_001'}
        }
        
        recommendation = self.fixed_agent.analyze(event)
        
        self.assertIsNotNone(recommendation)
        self.assertEqual(recommendation['action_type'], 'reroute_traffic')
        self.assertEqual(recommendation['risk_level'], 'medium')
    
    def test_prioritization(self):
        recommendations = [
            {'impact': 'minor', 'urgency': 'low', 'confidence': 0.5},
            {'impact': 'critical', 'urgency': 'immediate', 'confidence': 0.9},
            {'impact': 'major', 'urgency': 'high', 'confidence': 0.8}
        ]
        
        prioritized = self.master.prioritize_recommendations(recommendations)
        
        self.assertEqual(prioritized[0]['impact'], 'critical')

if __name__ == '__main__':
    unittest.main()
```

---

**End of Detailed Design Document**

This document provides implementation-level specifications for all major components of the autonomous network demo system.
