# Autonomous Network Solution - Functional Specification (Refined)

## Document Information
- **Version**: 2.0 (Refined based on requirements clarification)
- **Date**: October 27, 2025
- **Target**: Medium-scale demo, autonomous self-healing focus, containerized deployment on laptop

---

## Requirements Summary (Based on Clarification)

| Aspect | Specification |
|--------|--------------|
| **Scale** | Medium: 50-75 nodes, 2-3 regions, realistic topology |
| **Primary Focus** | Autonomous self-healing + Multi-domain correlation |
| **Simulation** | GNS3/EVE-NG emulation in containerized environment |
| **AI/ML** | Pre-trained models with static behavior (demo-ready) |
| **Fault Injection** | Manual injection via UI during demo |
| **Mobile Network** | Basic representation (simplified RAN + core) |
| **Dashboard** | Professional operations dashboard with drill-down |
| **Integrations** | Standalone (no external integrations required) |
| **Autonomy** | Tactical actions with approval mechanism |
| **Deployment** | Single laptop/workstation (all-in-one, portable) |

---

## 1. System Architecture Overview

### 1.1 Deployment Architecture (Laptop-Optimized)

```
┌─────────────────────────────────────────────────────────────────┐
│                    Laptop/Workstation                            │
│  Requirements: 16GB+ RAM, 8+ CPU cores, 100GB storage           │
│                                                                   │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │              Docker Compose Environment                     │ │
│  │                                                              │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │ │
│  │  │  Dashboard   │  │  API Gateway │  │  AI Agents   │    │ │
│  │  │  (React)     │  │  (FastAPI)   │  │  (Python)    │    │ │
│  │  └──────────────┘  └──────────────┘  └──────────────┘    │ │
│  │                                                              │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │ │
│  │  │  ML Models   │  │  Stream Proc │  │  Correlation │    │ │
│  │  │  (Pre-train) │  │  (Flink)     │  │  Engine      │    │ │
│  │  └──────────────┘  └──────────────┘  └──────────────┘    │ │
│  │                                                              │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │ │
│  │  │  InfluxDB    │  │  Neo4j       │  │  Redis       │    │ │
│  │  │  (Metrics)   │  │  (Topology)  │  │  (Cache)     │    │ │
│  │  └──────────────┘  └──────────────┘  └──────────────┘    │ │
│  │                                                              │ │
│  │  ┌────────────────────────────────────────────────────┐   │ │
│  │  │  Network Emulation (Containerlab + GNS3)           │   │ │
│  │  │  - 50-75 containerized network devices             │   │ │
│  │  │  - Cisco/Juniper images (cEOS, vMX, vSRX)          │   │ │
│  │  └────────────────────────────────────────────────────┘   │ │
│  └──────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 Resource Allocation (Laptop Constraints)

| Component | CPU | Memory | Storage | Instances |
|-----------|-----|--------|---------|-----------|
| Network Emulation | 4 cores | 8 GB | 20 GB | 1 |
| Dashboard | 0.5 cores | 512 MB | 1 GB | 1 |
| API Gateway | 0.5 cores | 512 MB | 1 GB | 1 |
| AI Agents | 1 core | 2 GB | 2 GB | 1 |
| ML Models | 1 core | 2 GB | 5 GB | 1 |
| Stream Processing | 0.5 cores | 1 GB | 2 GB | 1 |
| InfluxDB | 0.5 cores | 1 GB | 10 GB | 1 |
| Neo4j | 0.5 cores | 1 GB | 5 GB | 1 |
| Redis | 0.25 cores | 512 MB | 1 GB | 1 |
| **Total** | **9 cores** | **16.5 GB** | **48 GB** | **9** |

---

## 2. Network Topology Specification

### 2.1 Network Scale (Medium Demo)

**Total Nodes**: 50-75 devices across 3 layers and 2-3 regions

#### Region Distribution
- **Region 1 (North)**: 25-30 nodes
- **Region 2 (South)**: 20-25 nodes  
- **Region 3 (Central - Optional)**: 5-10 nodes (interconnect)

#### Layer Distribution

| Layer | Node Count | Device Types |
|-------|------------|--------------|
| **Core** | 6-8 nodes | Core routers, route reflectors |
| **Backbone** | 15-20 nodes | PE/P routers, optical nodes |
| **Access** | 25-35 nodes | Aggregation switches, access routers |
| **Mobile** | 4-12 nodes | Base stations (simplified), mobile core |

### 2.2 Network Domains

#### A. Fixed Network Domain (Primary)
**Core Layer** (6-8 nodes):
- 4-6 Core routers (Cisco CSR1000v or Juniper vMX)
- 2 Route reflectors
- Protocols: BGP (iBGP, eBGP), OSPF, MPLS-LDP

**Backbone Layer** (12-15 nodes):
- 8-10 PE routers (Provider Edge)
- 4-5 P routers (Provider)
- Services: L3VPN (5-8 VPNs), L2VPN (3-5 VPNs)
- Optical simulation: Simplified link state (up/down/degraded)

**Access Layer** (20-25 nodes):
- 15-20 Aggregation routers
- 5-10 Access switches
- Metro Ethernet services

#### B. Mobile Network Domain (Simplified)
**RAN** (4-6 nodes):
- 4-6 Base stations (simulated as routers with custom metrics)
- Backhaul links to mobile core
- Basic KPIs: Signal strength, throughput, connected users

**Mobile Core** (2-4 nodes):
- 2 EPC nodes (MME+SGW combined, PGW)
- Simplified signaling (no detailed protocol simulation)
- Session tracking and basic mobility

#### C. Data/IP Network (Integrated)
- BGP peering (10-15 sessions)
- MPLS LSPs (20-30 tunnels)
- Traffic engineering paths

### 2.3 Containerlab Topology Definition

```yaml
# topology.yml for Containerlab
name: autonomous-network-demo

topology:
  nodes:
    # Core Layer
    core-r1:
      kind: cisco_csr1000v
      image: csr1000v:17.3
      mgmt_ipv4: 172.20.20.11
      
    core-r2:
      kind: cisco_csr1000v
      image: csr1000v:17.3
      mgmt_ipv4: 172.20.20.12
    
    # Backbone PE routers
    pe-r1:
      kind: cisco_csr1000v
      image: csr1000v:17.3
      mgmt_ipv4: 172.20.20.21
      
    # Access aggregation
    agg-sw1:
      kind: linux
      image: alpine:latest
      mgmt_ipv4: 172.20.20.31
    
    # Mobile base station (simulated)
    bs-1:
      kind: linux
      image: alpine:latest
      mgmt_ipv4: 172.20.20.41
      
  links:
    - endpoints: ["core-r1:eth1", "core-r2:eth1"]
    - endpoints: ["core-r1:eth2", "pe-r1:eth1"]
    - endpoints: ["pe-r1:eth2", "agg-sw1:eth1"]
    # ... additional links
```

### 2.4 Traffic Generation

**Traffic Patterns**:
- Baseline: 40-60% utilization
- Peak simulation: 70-80% utilization
- Burst events: 90% for 10-30 seconds

**Traffic Tools**:
- iPerf3 for bandwidth testing
- hping3 for packet generation
- Custom Python scripts for application traffic

---

## 3. Fault Injection System (Manual Control)

### 3.1 Fault Injection UI

**Web-based Control Panel** for demo operator:

```
┌─────────────────────────────────────────────────────────┐
│              Fault Injection Control Panel              │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Fault Type: [Dropdown ▼]                              │
│  ┌─────────────────────────────────────────────┐       │
│  │ • Link Failure                               │       │
│  │ • Device CPU Spike                           │       │
│  │ • BGP Session Down                           │       │
│  │ • Optical Degradation                        │       │
│  │ • Interface Flapping                         │       │
│  │ • Mobile Cell Outage                         │       │
│  │ • DDoS Attack                                │       │
│  └─────────────────────────────────────────────┘       │
│                                                          │
│  Target: [Select Device/Link ▼]                        │
│  Severity: ○ Minor  ⦿ Major  ○ Critical                │
│  Duration: [___300___] seconds                          │
│                                                          │
│  Cascading Effect: ☑ Enable                            │
│  Affected Services: [Auto-calculate]                    │
│                                                          │
│  [Inject Fault]  [Stop]  [Reset All]                   │
│                                                          │
│  Active Faults:                                         │
│  • Link core-r1 → pe-r1: DOWN (120s remaining)         │
│  • Device bs-1: CPU 95% (manual stop required)         │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 3.2 Fault Injection API

```python
# Fault injection REST API
POST /api/v1/faults/inject
{
  "fault_type": "link_failure",
  "target": "link_core-r1_pe-r1",
  "severity": "major",
  "duration": 300,
  "cascading": true,
  "metadata": {
    "operator": "demo_user",
    "scenario": "backbone_failure"
  }
}

# Response
{
  "fault_id": "fault_001",
  "status": "injected",
  "timestamp": "2025-10-27T11:53:00Z",
  "affected_components": [
    "link_core-r1_pe-r1",
    "vpn_001",
    "vpn_002"
  ],
  "expected_alarms": 15
}
```

### 3.3 Pre-Defined Fault Scenarios

**Scenario Library** for quick demo execution:

| Scenario | Description | Duration | Complexity |
|----------|-------------|----------|------------|
| S1: Simple Link Failure | Single backbone link down | 5 min | Low |
| S2: Core Router Failure | Core router crash, BGP impact | 8 min | Medium |
| S3: Cascading Failure | Optical → IP → Service | 10 min | High |
| S4: Mobile Cell Outage | Base station down, handover | 6 min | Medium |
| S5: DDoS Attack | Traffic spike, mitigation | 7 min | Medium |
| S6: Gradual Degradation | Slow optical power decline | 12 min | Medium |

---

## 4. AI/ML System (Pre-Trained Models)

### 4.1 Model Architecture

**Approach**: Pre-trained models with static behavior (no real-time learning during demo)

**Model Storage**: Models trained offline, loaded at startup

```python
# Model loading at startup
class AIModelManager:
    def __init__(self):
        self.models = {
            'anomaly_detector': self.load_model('models/anomaly_detector.pkl'),
            'alarm_classifier': self.load_model('models/alarm_classifier.pkl'),
            'root_cause_analyzer': self.load_model('models/root_cause.pkl')
        }
    
    def load_model(self, path):
        """Load pre-trained model from disk"""
        with open(path, 'rb') as f:
            return pickle.load(f)
```

### 4.2 Anomaly Detection Model

**Model**: Isolation Forest (pre-trained)

**Training Data**: 
- 6 months of synthetic network data
- 1000+ labeled anomaly examples
- Normal operation patterns

**Features** (15 features):
- Interface utilization (%)
- Packet loss rate (%)
- Latency (ms)
- CPU utilization (%)
- Memory utilization (%)
- Error rate (errors/sec)
- BGP session count
- Route count
- Time of day (hour)
- Day of week
- Historical deviation
- Neighbor status
- Link count
- Traffic rate change
- Queue depth

**Performance**:
- Accuracy: 94%
- False positive rate: 8%
- Detection latency: <2 seconds

### 4.3 Alarm Classification Model

**Model**: Random Forest Classifier (pre-trained)

**Classes**:
- Real Fault (70% of training data)
- False Positive (30% of training data)

**Features** (12 features):
- Alarm type
- Severity
- Source device type
- Time of day
- Correlated alarm count
- Maintenance window active (boolean)
- Historical recurrence
- Topology position
- Affected service count
- Duration
- Error pattern
- Neighbor alarm count

**Performance**:
- Accuracy: 92%
- Precision: 89%
- Recall: 94%
- F1 Score: 0.91

### 4.4 Root Cause Analysis

**Approach**: Rule-based + Graph traversal (deterministic)

**Algorithm**:
1. Build dependency graph from topology
2. Identify all affected nodes
3. Find earliest event (temporal)
4. Find upstream node (topological)
5. Apply causal rules
6. Score candidates
7. Select highest score as root cause

**Causal Rules** (examples):
```python
rules = {
    'optical_failure': {
        'causes': ['ip_link_down', 'bgp_session_down', 'vpn_down'],
        'confidence': 0.95
    },
    'bgp_session_down': {
        'causes': ['route_withdrawal', 'service_impact'],
        'confidence': 0.90
    },
    'cpu_spike': {
        'causes': ['latency_increase', 'packet_loss'],
        'confidence': 0.85
    }
}
```

---

## 5. AI Agent System (Autonomous Self-Healing Focus)

### 5.1 Agent Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Master Agent                          │
│  (Coordination, Approval, Escalation)                   │
└────────────────────┬────────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        │            │            │
┌───────▼──────┐ ┌──▼────────┐ ┌─▼──────────┐
│ Fixed Network│ │  Mobile   │ │  Security  │
│    Agent     │ │  Network  │ │   Agent    │
│              │ │   Agent   │ │            │
└──────────────┘ └───────────┘ └────────────┘
```

### 5.2 Autonomous Action Framework

**Action Approval Levels**:

| Risk Level | Action Examples | Approval Required |
|------------|----------------|-------------------|
| **Low** | Interface reset, cache clear, log collection | Auto-execute |
| **Medium** | Failover to backup, QoS adjustment | Auto-execute + notify |
| **High** | Configuration change, rerouting | Human approval required |
| **Critical** | Device reboot, service migration | Human approval + confirmation |

**Approval UI**:
```
┌─────────────────────────────────────────────────────────┐
│           Pending Action Approval                       │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Action: Reroute traffic via alternate path             │
│  Target: VPN_001 (10 affected users)                   │
│  Risk: HIGH                                             │
│  Confidence: 92%                                        │
│                                                          │
│  Root Cause: Link core-r1 → pe-r1 failure              │
│  Expected Outcome: Service restoration in 30 seconds    │
│  Rollback Plan: Revert to original path                │
│                                                          │
│  Success Probability: 95%                               │
│  Side Effects: Possible 2-3 second traffic disruption  │
│                                                          │
│  [Approve] [Reject] [View Details]                     │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 5.3 Self-Healing Workflow

**Tactical Actions** (with approval):

1. **Traffic Rerouting**
   - Trigger: Link failure detected
   - Action: Activate pre-computed backup path
   - Approval: Required if affects >5 services
   - Execution time: 10-30 seconds
   - Rollback: Automatic if verification fails

2. **Failover Activation**
   - Trigger: Device failure or high CPU
   - Action: Switch to standby device/path
   - Approval: Required for core devices
   - Execution time: 30-60 seconds
   - Rollback: Manual revert available

3. **QoS Policy Adjustment**
   - Trigger: Congestion detected
   - Action: Increase priority for critical traffic
   - Approval: Auto-execute + notify
   - Execution time: 5-10 seconds
   - Rollback: Automatic after 15 minutes

4. **Interface Reset**
   - Trigger: Interface flapping or errors
   - Action: Shutdown/no shutdown interface
   - Approval: Auto-execute
   - Execution time: 5 seconds
   - Rollback: N/A (low risk)

5. **BGP Session Reset**
   - Trigger: BGP session stuck
   - Action: Clear BGP neighbor
   - Approval: Required for eBGP
   - Execution time: 10-20 seconds
   - Rollback: N/A (session re-establishes)

### 5.4 Action Execution Engine

```python
class ActionExecutor:
    def __init__(self):
        self.pending_approvals = []
        self.action_history = []
    
    def execute_action(self, action):
        """Execute action with approval check"""
        
        # Check risk level
        if action.risk_level == 'high' or action.risk_level == 'critical':
            # Require human approval
            approval_id = self.request_approval(action)
            self.pending_approvals.append({
                'id': approval_id,
                'action': action,
                'timestamp': datetime.now()
            })
            return {'status': 'pending_approval', 'approval_id': approval_id}
        
        # Auto-execute low/medium risk actions
        result = self._perform_action(action)
        
        # Verify outcome
        if self._verify_success(action, result):
            self.action_history.append({
                'action': action,
                'result': 'success',
                'timestamp': datetime.now()
            })
            return {'status': 'success', 'result': result}
        else:
            # Rollback if failed
            self._rollback(action)
            return {'status': 'failed', 'rolled_back': True}
    
    def approve_action(self, approval_id):
        """Human approves pending action"""
        action = self.get_pending_action(approval_id)
        return self.execute_action(action)
```

---

## 6. Multi-Domain Correlation Engine

### 6.1 Correlation Strategy

**Primary Focus**: Cross-domain correlation for root cause analysis

**Correlation Windows**:
- Temporal: 60 seconds (events within 1 minute)
- Spatial: 3 hops (topologically connected)

### 6.2 Correlation Rules

**Fixed Network Correlations**:
```python
fixed_network_rules = [
    {
        'name': 'optical_to_ip',
        'pattern': ['optical_failure', 'ip_link_down'],
        'time_window': 10,  # seconds
        'confidence': 0.95,
        'root_cause': 'optical_failure'
    },
    {
        'name': 'bgp_to_service',
        'pattern': ['bgp_session_down', 'vpn_down'],
        'time_window': 30,
        'confidence': 0.90,
        'root_cause': 'bgp_session_down'
    }
]
```

**Mobile Network Correlations**:
```python
mobile_network_rules = [
    {
        'name': 'cell_outage_handover',
        'pattern': ['cell_down', 'handover_failure'],
        'time_window': 20,
        'confidence': 0.92,
        'root_cause': 'cell_down'
    },
    {
        'name': 'backhaul_to_cell',
        'pattern': ['backhaul_link_down', 'cell_unreachable'],
        'time_window': 15,
        'confidence': 0.93,
        'root_cause': 'backhaul_link_down'
    }
]
```

**Inter-Domain Correlations**:
```python
inter_domain_rules = [
    {
        'name': 'transport_to_service',
        'pattern': ['transport_failure', 'ip_routing_issue', 'service_down'],
        'time_window': 60,
        'confidence': 0.88,
        'root_cause': 'transport_failure'
    }
]
```

### 6.3 Correlation Engine Implementation

```python
class CorrelationEngine:
    def __init__(self):
        self.rules = self.load_correlation_rules()
        self.event_buffer = []
    
    def correlate_events(self, new_event):
        """Correlate new event with buffered events"""
        
        # Add to buffer
        self.event_buffer.append(new_event)
        
        # Clean old events (>5 minutes)
        self.clean_buffer()
        
        # Find correlations
        correlations = []
        for rule in self.rules:
            matches = self.find_pattern_matches(rule, self.event_buffer)
            if matches:
                correlation = {
                    'rule': rule['name'],
                    'events': matches,
                    'root_cause': self.identify_root_cause(matches, rule),
                    'confidence': rule['confidence'],
                    'affected_services': self.get_affected_services(matches)
                }
                correlations.append(correlation)
        
        return correlations
    
    def identify_root_cause(self, events, rule):
        """Identify root cause from correlated events"""
        # Find earliest event
        earliest = min(events, key=lambda e: e['timestamp'])
        
        # Check if matches rule's root cause pattern
        if earliest['type'] == rule['root_cause']:
            return {
                'event': earliest,
                'confidence': rule['confidence']
            }
        
        return None
```


---

## 7. Dashboard (Professional Operations Focus)

### 7.1 Dashboard Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  Autonomous Network Operations Dashboard                        │
├────────────┬────────────────────────────────────────────────────┤
│            │                                                     │
│  Topology  │  Network Status Overview                           │
│  View      │  ┌──────────┬──────────┬──────────┬──────────┐   │
│            │  │ Nodes    │ Links    │ Services │ Alarms   │   │
│  [Filter]  │  │ 68/72    │ 95/98    │ 12/15    │ 3 Active │   │
│  ○ All     │  │ 94% UP   │ 97% UP   │ 80% OK   │ 2 Major  │   │
│  ○ Core    │  └──────────┴──────────┴──────────┴──────────┘   │
│  ○ Backbone│                                                     │
│  ○ Access  │  KPI Trends (Last 1 Hour)                         │
│  ○ Mobile  │  ┌─────────────────────────────────────────────┐ │
│            │  │ Latency: ▂▃▅▄▃▂▃▄▅▇▅▃▂ (Avg: 12ms)        │ │
│  [Layers]  │  │ Throughput: ▅▅▆▆▇▇▆▅▅▄▄▅▅ (Avg: 45Gbps)  │ │
│  ☑ Physical│  │ Packet Loss: ▁▁▁▂▁▁▁▁▁▁▁ (Avg: 0.02%)    │ │
│  ☑ Logical │  └─────────────────────────────────────────────┘ │
│  ☑ Service │                                                     │
│            │  Active Incidents                                  │
│            │  ┌─────────────────────────────────────────────┐ │
│            │  │ INC-001 | Major | Link core-r1→pe-r1 DOWN  │ │
│            │  │ Root Cause: Fiber cut (92% confidence)     │ │
│            │  │ Affected: VPN_001, VPN_002 (15 users)      │ │
│            │  │ Action: Reroute pending approval           │ │
│            │  │ [View Details] [Approve Action]            │ │
│            │  └─────────────────────────────────────────────┘ │
│            │                                                     │
└────────────┴─────────────────────────────────────────────────────┘
```

### 7.2 Dashboard Views

#### Main Dashboard (Default View)
- Network topology (interactive graph)
- KPI summary cards
- Active alarms panel
- Recent AI agent actions
- System health indicators

#### Topology View (Detailed)
- Interactive network graph with D3.js
- Node coloring by status (green/yellow/red)
- Link thickness by capacity
- Zoom, pan, filter capabilities
- Click for node/link details
- Path highlighting

#### Alarms View
- Real-time alarm feed
- Filtering by severity, domain, status
- AI classification badge (Real/False Positive)
- Correlation grouping
- Drill-down to details

#### AI Agents View
- Agent status indicators
- Decision log (last 50 actions)
- Pending approvals
- Action history with outcomes
- Learning metrics (static for demo)

#### Analytics View
- Historical KPI trends (1h, 24h, 7d)
- Comparison charts (before/after incidents)
- MTTR statistics
- Automation success rate
- False positive reduction metrics

### 7.3 Dashboard Technology Stack

```javascript
// Frontend: React.js
const DashboardApp = () => {
  return (
    <div className="dashboard">
      <Header />
      <Sidebar />
      <MainContent>
        <TopologyView />
        <KPIPanel />
        <AlarmPanel />
        <AIAgentPanel />
      </MainContent>
    </div>
  );
};

// Topology visualization with D3.js
const TopologyView = () => {
  useEffect(() => {
    // Initialize D3 force-directed graph
    const simulation = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links))
      .force("charge", d3.forceManyBody())
      .force("center", d3.forceCenter());
    
    // Real-time updates via WebSocket
    const ws = new WebSocket('ws://localhost:8000/ws/topology');
    ws.onmessage = (event) => {
      updateTopology(JSON.parse(event.data));
    };
  }, []);
};
```

### 7.4 Key Dashboard Features

**Interactive Topology**:
- Click node → Show details panel
- Click link → Show utilization graph
- Right-click → Context menu (inject fault, view logs)
- Hover → Tooltip with quick stats
- Search → Find and highlight node/service

**Drill-Down Capabilities**:
- Alarm → Root cause → Affected components → Recommended actions
- Node → Interfaces → Metrics → Historical trends
- Service → Dependencies → Health status → SLA compliance

**Real-Time Updates**:
- WebSocket connection for live data
- Update frequency: 1-2 seconds
- Smooth animations for state changes
- No page refresh required

---

## 8. Implementation Specifications

### 8.1 Docker Compose Configuration

```yaml
version: '3.8'

services:
  # Network Emulation
  containerlab:
    image: ghcr.io/srl-labs/containerlab:latest
    privileged: true
    volumes:
      - ./topology.yml:/topology.yml
      - ./configs:/configs
    command: deploy -t /topology.yml
    networks:
      - mgmt

  # Dashboard Frontend
  dashboard:
    build: ./dashboard
    ports:
      - "3000:3000"
    environment:
      - REACT_APP_API_URL=http://api:8000
    depends_on:
      - api
    networks:
      - mgmt

  # API Gateway
  api:
    build: ./api
    ports:
      - "8000:8000"
    environment:
      - INFLUXDB_URL=http://influxdb:8086
      - NEO4J_URL=bolt://neo4j:7687
      - REDIS_URL=redis://redis:6379
    depends_on:
      - influxdb
      - neo4j
      - redis
    volumes:
      - ./models:/app/models
    networks:
      - mgmt

  # AI Agents
  ai-agents:
    build: ./ai-agents
    environment:
      - API_URL=http://api:8000
    depends_on:
      - api
    volumes:
      - ./models:/app/models
    networks:
      - mgmt

  # Stream Processing
  flink:
    image: flink:1.17
    ports:
      - "8081:8081"
    environment:
      - JOB_MANAGER_RPC_ADDRESS=flink
    networks:
      - mgmt

  # Time-series Database
  influxdb:
    image: influxdb:2.7
    ports:
      - "8086:8086"
    environment:
      - INFLUXDB_DB=network_metrics
      - INFLUXDB_ADMIN_USER=admin
      - INFLUXDB_ADMIN_PASSWORD=admin123
    volumes:
      - influxdb-data:/var/lib/influxdb2
    networks:
      - mgmt

  # Graph Database
  neo4j:
    image: neo4j:5.12
    ports:
      - "7474:7474"
      - "7687:7687"
    environment:
      - NEO4J_AUTH=neo4j/password
    volumes:
      - neo4j-data:/data
    networks:
      - mgmt

  # Cache
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    networks:
      - mgmt

  # Data Collectors
  collectors:
    build: ./collectors
    environment:
      - KAFKA_BROKER=kafka:9092
    depends_on:
      - kafka
    networks:
      - mgmt

  # Message Queue
  kafka:
    image: confluentinc/cp-kafka:7.5.0
    ports:
      - "9092:9092"
    environment:
      - KAFKA_ZOOKEEPER_CONNECT=zookeeper:2181
      - KAFKA_ADVERTISED_LISTENERS=PLAINTEXT://kafka:9092
    depends_on:
      - zookeeper
    networks:
      - mgmt

  zookeeper:
    image: confluentinc/cp-zookeeper:7.5.0
    environment:
      - ZOOKEEPER_CLIENT_PORT=2181
    networks:
      - mgmt

networks:
  mgmt:
    driver: bridge

volumes:
  influxdb-data:
  neo4j-data:
```

### 8.2 Startup Script

```bash
#!/bin/bash
# start-demo.sh

echo "Starting Autonomous Network Demo..."

# Check system resources
echo "Checking system requirements..."
TOTAL_MEM=$(free -g | awk '/^Mem:/{print $2}')
if [ $TOTAL_MEM -lt 16 ]; then
    echo "Warning: Less than 16GB RAM available"
fi

# Start services
echo "Starting Docker containers..."
docker-compose up -d

# Wait for services to be ready
echo "Waiting for services to initialize..."
sleep 30

# Load network topology
echo "Deploying network topology..."
docker exec containerlab containerlab deploy -t /topology.yml

# Initialize databases
echo "Initializing databases..."
python scripts/init_databases.py

# Load pre-trained models
echo "Loading AI/ML models..."
python scripts/load_models.py

# Start data collectors
echo "Starting data collectors..."
python scripts/start_collectors.py

# Populate initial data
echo "Generating baseline traffic..."
python scripts/generate_traffic.py --duration 60

echo "Demo ready! Access dashboard at http://localhost:3000"
echo "Fault injection UI at http://localhost:3000/faults"
```

### 8.3 API Endpoints (Core)

```python
# FastAPI application
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Autonomous Network API")

# Topology
@app.get("/api/v1/topology")
async def get_topology():
    """Get complete network topology"""
    return topology_service.get_topology()

@app.get("/api/v1/topology/nodes/{node_id}")
async def get_node(node_id: str):
    """Get node details"""
    return topology_service.get_node(node_id)

# Metrics
@app.get("/api/v1/metrics/kpis")
async def get_kpis():
    """Get current KPIs"""
    return metrics_service.get_current_kpis()

@app.get("/api/v1/metrics/nodes/{node_id}")
async def get_node_metrics(node_id: str, timerange: str = "1h"):
    """Get node metrics"""
    return metrics_service.get_node_metrics(node_id, timerange)

# Alarms
@app.get("/api/v1/alarms")
async def get_alarms(severity: str = None, status: str = None):
    """Get alarms with optional filtering"""
    return alarm_service.get_alarms(severity, status)

@app.get("/api/v1/alarms/{alarm_id}")
async def get_alarm(alarm_id: str):
    """Get alarm details"""
    return alarm_service.get_alarm(alarm_id)

# Incidents
@app.get("/api/v1/incidents")
async def get_incidents():
    """Get active incidents"""
    return incident_service.get_incidents()

@app.get("/api/v1/incidents/{incident_id}/root-cause")
async def get_root_cause(incident_id: str):
    """Get root cause analysis"""
    return correlation_service.get_root_cause(incident_id)

# AI Agents
@app.get("/api/v1/agents/status")
async def get_agents_status():
    """Get all agents status"""
    return agent_service.get_all_status()

@app.get("/api/v1/agents/actions")
async def get_agent_actions(limit: int = 50):
    """Get recent agent actions"""
    return agent_service.get_actions(limit)

# Actions
@app.post("/api/v1/actions/approve/{approval_id}")
async def approve_action(approval_id: str):
    """Approve pending action"""
    return action_service.approve(approval_id)

@app.post("/api/v1/actions/reject/{approval_id}")
async def reject_action(approval_id: str):
    """Reject pending action"""
    return action_service.reject(approval_id)

# Fault Injection
@app.post("/api/v1/faults/inject")
async def inject_fault(fault: FaultRequest):
    """Inject fault for demo"""
    return fault_service.inject(fault)

@app.delete("/api/v1/faults/{fault_id}")
async def stop_fault(fault_id: str):
    """Stop active fault"""
    return fault_service.stop(fault_id)

# WebSocket for real-time updates
@app.websocket("/ws/events")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    while True:
        event = await event_queue.get()
        await websocket.send_json(event)
```

---

## 9. Demo Execution Guide

### 9.1 Pre-Demo Checklist

- [ ] Laptop fully charged or plugged in
- [ ] All Docker containers running
- [ ] Network topology deployed (68-72 nodes up)
- [ ] Dashboard accessible at http://localhost:3000
- [ ] Baseline traffic generating (40-60% utilization)
- [ ] All KPIs showing normal values
- [ ] No active alarms
- [ ] AI agents in "idle" state
- [ ] Fault injection UI tested
- [ ] Backup demo video ready (if needed)

### 9.2 Demo Flow (30 minutes)

**Phase 1: Introduction (3 min)**
- Show normal network operation
- Explain topology (2-3 regions, 3 layers)
- Point out key KPIs (latency, throughput, availability)
- Show AI agents monitoring

**Phase 2: Scenario 1 - Simple Link Failure (7 min)**
1. Inject: Backbone link failure (core-r1 → pe-r1)
2. Show: Alarm generated within 5 seconds
3. Show: AI classifies as "Real Fault" (92% confidence)
4. Show: Correlation identifies affected VPNs
5. Show: Agent recommends reroute action
6. Approve: Action execution
7. Show: Service restored in 30 seconds
8. Show: Ticket auto-generated

**Phase 3: Scenario 2 - Cascading Failure (10 min)**
1. Inject: Core router CPU spike (95%)
2. Show: Multiple symptoms appear (latency, packet loss, BGP flaps)
3. Show: Correlation engine groups 15 alarms → 1 root cause
4. Show: Multi-domain impact (fixed + mobile)
5. Show: Agent analyzes options (3 alternatives)
6. Show: Risk assessment for each option
7. Approve: Failover to backup router
8. Show: Coordinated recovery across domains
9. Show: MTTR comparison (2 min vs 20 min manual)

**Phase 4: Scenario 3 - False Positive Filtering (5 min)**
1. Inject: Maintenance window + interface flaps
2. Show: 50+ alarms generated
3. Show: AI classifies 95% as false positives
4. Show: Clean alarm panel (only 3 real issues)
5. Explain: NOC efficiency improvement

**Phase 5: Results & Metrics (5 min)**
- Show KPI improvements dashboard
- Compare: Traditional vs AI-driven operations
- Highlight: 60% MTTR reduction, 80% false positive reduction
- Show: Automation success rate (95%+)
- Discuss: ROI and business value

### 9.3 Demo Scenarios (Detailed)

**Scenario 1: Simple Link Failure**
```bash
# Fault injection
curl -X POST http://localhost:8000/api/v1/faults/inject \
  -H "Content-Type: application/json" \
  -d '{
    "fault_type": "link_failure",
    "target": "link_core-r1_pe-r1",
    "severity": "major",
    "duration": 300
  }'

# Expected timeline:
# T+0s: Link goes down
# T+2s: Alarm generated
# T+3s: AI classifies as real fault
# T+5s: Correlation identifies root cause
# T+7s: Agent recommends reroute
# T+10s: Human approves action
# T+15s: Reroute executed
# T+20s: Service restored
# T+25s: Ticket created
```

**Scenario 2: Cascading Failure**
```bash
# Fault injection
curl -X POST http://localhost:8000/api/v1/faults/inject \
  -H "Content-Type: application/json" \
  -d '{
    "fault_type": "device_cpu_spike",
    "target": "core-r1",
    "severity": "critical",
    "duration": 600,
    "cascading": true
  }'

# Expected impact:
# - 15 alarms generated
# - 3 BGP sessions affected
# - 5 VPNs degraded
# - 2 mobile cells impacted
# - Correlation groups all to single root cause
```

---

## 10. Testing & Validation

### 10.1 Functional Tests

| Test Case | Expected Result | Pass Criteria |
|-----------|----------------|---------------|
| Network topology loads | 68-72 nodes visible | All nodes up |
| Baseline traffic generates | 40-60% utilization | Stable for 5 min |
| Fault injection works | Fault applied within 2s | Confirmed in logs |
| Alarm generation | Alarm within 5s of fault | Timestamp verified |
| AI classification | >90% accuracy | Tested on 20 faults |
| Correlation engine | Groups related alarms | <60s correlation time |
| Root cause analysis | Correct identification | >90% accuracy |
| Action recommendation | Valid action proposed | Risk assessed |
| Action execution | Completes successfully | Verified outcome |
| Dashboard updates | Real-time refresh | <2s latency |

### 10.2 Performance Tests

| Metric | Target | Measurement |
|--------|--------|-------------|
| System startup time | <5 minutes | From script start to ready |
| Dashboard load time | <3 seconds | Initial page load |
| Topology render time | <2 seconds | 70 nodes + 100 links |
| Alarm detection latency | <5 seconds | Fault to alarm |
| API response time | <100ms (P95) | 100 requests sample |
| WebSocket latency | <500ms | Real-time updates |
| Memory usage | <14 GB | Stable operation |
| CPU usage | <80% | Average load |

### 10.3 Demo Rehearsal Checklist

- [ ] Run through all 3 scenarios
- [ ] Verify timing (each scenario duration)
- [ ] Test fault injection UI
- [ ] Test action approval flow
- [ ] Verify dashboard responsiveness
- [ ] Check all visualizations render correctly
- [ ] Test on target laptop hardware
- [ ] Prepare backup plans for common issues
- [ ] Record demo video as backup

---

## 11. Deliverables

### 11.1 Software Components

- [ ] Docker Compose configuration
- [ ] Network topology definition (Containerlab)
- [ ] Dashboard application (React.js)
- [ ] API Gateway (FastAPI)
- [ ] AI Agents implementation
- [ ] Pre-trained ML models
- [ ] Data collectors
- [ ] Correlation engine
- [ ] Fault injection system
- [ ] Database initialization scripts

### 11.2 Documentation

- [ ] This functional specification
- [ ] User guide (dashboard navigation)
- [ ] Demo execution guide
- [ ] API documentation
- [ ] Deployment guide
- [ ] Troubleshooting guide

### 11.3 Demo Materials

- [ ] Demo script (talking points)
- [ ] Presentation slides
- [ ] Demo video (backup)
- [ ] Use case scenarios
- [ ] ROI calculator

---

## 12. Success Criteria

### 12.1 Technical Metrics

| Metric | Target | Achieved |
|--------|--------|----------|
| Fault detection time | <5 seconds | _____ |
| Root cause accuracy | >90% | _____ |
| False positive reduction | >80% | _____ |
| Automation success rate | >95% | _____ |
| MTTR reduction | >60% | _____ |
| System uptime during demo | 100% | _____ |
| Dashboard responsiveness | <2s updates | _____ |

### 12.2 Demo Execution

- [ ] All scenarios execute successfully
- [ ] No system crashes or errors
- [ ] Dashboard remains responsive
- [ ] AI agents make correct decisions
- [ ] Actions execute as expected
- [ ] Timing stays within planned duration
- [ ] Audience engagement maintained

---

## Appendix: Quick Reference

### System URLs
- Dashboard: http://localhost:3000
- Fault Injection: http://localhost:3000/faults
- API Docs: http://localhost:8000/docs
- InfluxDB: http://localhost:8086
- Neo4j: http://localhost:7474

### Docker Commands
```bash
# Start demo
./start-demo.sh

# Stop demo
docker-compose down

# View logs
docker-compose logs -f [service_name]

# Restart service
docker-compose restart [service_name]

# Check status
docker-compose ps
```

### Emergency Procedures
1. **Dashboard not loading**: Restart dashboard container
2. **Network devices not responding**: Redeploy Containerlab topology
3. **AI agents not working**: Check models loaded, restart ai-agents service
4. **Database connection issues**: Restart database containers
5. **Complete failure**: Use backup demo video

---

**End of Refined Functional Specification**
