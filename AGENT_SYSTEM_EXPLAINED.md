# AI Agent System - Complete Guide

## Overview

The system uses a **multi-agent swarm architecture** where specialized AI agents collaborate to analyze network issues and recommend actions. Think of it as a team of network experts, each with their own specialty.

## The Four Agents

### 1. 🎯 Master Agent (Orchestrator)
**Role**: Network Operations Coordinator

**What it does**:
- **First responder** to all network alarms
- **Triages** alarms to determine which specialist should handle them
- **Analyzes** alarm severity and urgency
- **Routes** issues to the appropriate domain expert

**Decision Logic**:
- Core/Backbone/Access nodes → Fixed Network Agent
- Mobile nodes → Mobile Network Agent
- Security anomalies → Security Agent

**Example Activity**:
```
"Analyzing critical alarm on core-1 (Status: critical)"
"Network status check"
```

### 2. 🔧 Fixed Network Agent (Specialist)
**Role**: Fixed Network Operations Expert

**What it does**:
- **Analyzes** core router, backbone, and access network issues
- **Evaluates** routing protocols, capacity, and connectivity
- **Assesses** customer impact and service degradation
- **Recommends** specific technical remediation steps

**Expertise Areas**:
- Core routers (high availability, routing protocols)
- Backbone networks (capacity, latency, connectivity)
- Access networks (last-mile, customer impact)

**Analysis Process**:
1. Gathers node metrics (CPU, memory, bandwidth)
2. Checks topology and neighbor relationships
3. Correlates with other affected nodes
4. Reviews historical trends
5. Classifies alarm type and severity
6. Determines root cause
7. Recommends action (restart, reroute, monitor)

**Example Activity**:
```
"Completed analysis: High CPU utilization - Recommended: restart"
"Alarm analysis"
```

### 3. 📱 Mobile Network Agent (Specialist)
**Role**: Mobile Network Operations Expert

**What it does**:
- **Analyzes** Radio Access Network (RAN) issues
- **Evaluates** packet core problems
- **Monitors** handover and mobility management
- **Assesses** signal quality and capacity

**Expertise Areas**:
- RAN (base stations, cell sites)
- Packet core (EPC, 5GC)
- Mobility management (handovers)
- Signal quality and coverage

**Example Activity**:
```
"Analyzing mobile-1 performance degradation"
"Mobile network analysis"
```

### 4. 🔒 Security Agent (Specialist)
**Role**: Network Security Expert

**What it does**:
- **Detects** security anomalies and threats
- **Analyzes** unusual traffic patterns
- **Identifies** potential attacks or breaches
- **Evaluates** access control issues

**Expertise Areas**:
- Threat detection
- Traffic anomaly analysis
- Attack pattern recognition
- Security policy enforcement

**Example Activity**:
```
"Security analysis pending"
"Investigating anomalous traffic pattern"
```

## How They Collaborate

### Workflow: Alarm Processing

```
1. ALARM DETECTED
   ↓
2. Master Agent receives alarm
   ↓
3. Master Agent triages:
   - Analyzes node type
   - Determines severity
   - Identifies domain
   ↓
4. Routes to Specialist:
   ├─→ Fixed Network Agent (core/backbone/access)
   ├─→ Mobile Network Agent (mobile nodes)
   └─→ Security Agent (security events)
   ↓
5. Specialist performs deep analysis:
   - Gathers comprehensive data
   - Correlates events
   - Reviews history
   - Determines root cause
   ↓
6. Specialist recommends action:
   - restart (isolated high utilization)
   - reroute (widespread issue)
   - monitor (warning level)
   - none (within normal range)
   ↓
7. Action displayed in UI
   ↓
8. User can execute recommended action
```

### Example Collaboration Scenario

**Scenario**: Core router experiencing high CPU

```
Step 1: System Monitor detects high CPU on core-1
        Activity: "Node core-1 became CRITICAL (CPU: 96.5%, Memory: 88.2%)"

Step 2: Master Agent receives alarm
        Activity: "Analyzing critical alarm on core-1 (Status: critical)"
        Decision: "This is a fixed network issue" → Routes to Fixed Network Agent

Step 3: Fixed Network Agent analyzes
        - Checks current metrics: CPU 96%, Memory 88%
        - Reviews topology: 8 neighbors connected
        - Correlates events: 2 other nodes affected
        - Checks history: CPU spiked in last 10 minutes
        - Classification: Resource exhaustion
        
Step 4: Fixed Network Agent recommends
        Activity: "Completed analysis: Resource exhaustion due to traffic spike - Recommended: restart"
        Recommendation: "restart" (isolated issue, restart will clear resources)

Step 5: User executes action
        - Clicks "Restart" button in UI
        - Remediation Agent executes restart
        Activity: "Initiating restart on core-1"
        
Step 6: Recovery
        - Node restarts (10 seconds)
        Activity: "Node core-1 restarted successfully! Status: NORMAL (CPU: 25.3%, Memory: 35.1%)"
```

## Operating Modes

### 1. AI-Powered Mode (with Ollama)
When Ollama LLM is available:
- Agents use **natural language reasoning**
- **Context-aware** analysis with full understanding
- **Adaptive** recommendations based on complex patterns
- **Detailed** explanations in plain English

**Requirements**:
- Ollama running locally
- Model loaded (e.g., llama2, mistral)

### 2. Rule-Based Mode (fallback)
When Ollama is not available:
- Uses **deterministic rules** and thresholds
- **Fast** and reliable
- **Predictable** behavior
- Still effective for common scenarios

**Rules**:
- CPU > 95% or Memory > 90% → CRITICAL
- Affected nodes > 2 → Recommend "reroute"
- Affected nodes ≤ 2 → Recommend "restart"
- CPU > 80% or Memory > 75% → WARNING → "monitor"
- Otherwise → "none"

## Agent Intelligence

### Data Sources
Each agent has access to:
1. **Real-time metrics**: CPU, memory, bandwidth
2. **Topology information**: Neighbors, connections, relationships
3. **Event correlation**: Related alarms, affected nodes
4. **Historical data**: Trends over time
5. **Alarm classification**: ML-based alarm categorization

### Decision Factors
Agents consider:
- **Severity**: How critical is the issue?
- **Scope**: How many nodes affected?
- **Trend**: Getting worse or improving?
- **Impact**: Customer/service impact?
- **History**: Has this happened before?
- **Topology**: Will action affect other nodes?

### Recommended Actions

| Action | When Used | Impact |
|--------|-----------|--------|
| **restart** | Isolated high utilization | Node reboots, clears resources |
| **reroute** | Widespread issue, multiple nodes | Traffic redirected to healthy paths |
| **monitor** | Warning level, not critical | Increased observation, no intervention |
| **none** | Normal operation | Continue standard monitoring |

## Monitoring Agent Activity

### In the Dashboard
The **Agent Activity Monitor** panel shows:
- **Agent name**: Which agent is working
- **Action**: What they're doing
- **Target**: Which node/network
- **Timestamp**: When it happened
- **Status changes**: Color-coded indicators

### Activity Types

**System Monitor**:
- "Network monitoring system initialized"
- "Monitoring network health across all layers"
- "Checking node performance metrics"

**Alert System**:
- "Node X became CRITICAL"
- "Node X degraded to WARNING"

**Master Agent**:
- "Analyzing critical alarm on X"
- "Network status check"

**Fixed Network Specialist**:
- "Completed analysis: [root cause] - Recommended: [action]"
- "Alarm analysis"

**Remediation Agent**:
- "Initiating restart on X"
- "Executed restart on X"

**Recovery Agent**:
- "Node X recovered to NORMAL ✓"
- "Node X restarted successfully!"

## Benefits of Multi-Agent Architecture

### 1. Specialization
Each agent is an expert in their domain, providing deeper analysis than a single generalist agent.

### 2. Scalability
New specialist agents can be added without modifying existing ones (e.g., IoT Agent, Cloud Agent).

### 3. Parallel Processing
Multiple agents can analyze different issues simultaneously.

### 4. Explainability
Clear chain of reasoning: Master triages → Specialist analyzes → Action recommended.

### 5. Flexibility
Can operate with AI (Ollama) or without (rule-based), adapting to available resources.

### 6. Collaboration
Agents share data and context, building on each other's insights.

## Technical Implementation

### Agent Base Class
```python
class NetworkAgent:
    - name: Agent identifier
    - system_prompt: Domain expertise definition
    - model: LLM for reasoning
    - process(): Analyze with context
```

### Swarm Orchestrator
```python
class NetworkSwarm:
    - master: MasterAgent (triage)
    - fixed_network: FixedNetworkAgent
    - mobile_network: MobileNetworkAgent
    - security: SecurityAgent
    - process_alarm(): Route and analyze
```

### Integration Points
1. **API Server**: Receives alarms, calls swarm
2. **WebSocket**: Streams agent activity to UI
3. **Dashboard**: Displays agent actions in real-time
4. **Tools**: Agents use tools to gather data

## Future Enhancements

### Planned Features
1. **Learning from outcomes**: Track action effectiveness
2. **Predictive analysis**: Anticipate issues before they occur
3. **Cross-domain collaboration**: Agents consult each other
4. **Human feedback loop**: Learn from operator decisions
5. **Automated remediation**: Execute actions without human approval (with safeguards)

### Additional Agents
- **Capacity Planning Agent**: Forecast resource needs
- **Performance Optimization Agent**: Tune network parameters
- **Compliance Agent**: Ensure regulatory compliance
- **Cost Optimization Agent**: Balance performance vs. cost

## Summary

The agent system provides **intelligent, automated network operations** through:
- **Master Agent**: Coordinates and triages
- **Fixed Network Agent**: Analyzes wired infrastructure
- **Mobile Network Agent**: Handles wireless networks
- **Security Agent**: Monitors threats

They **collaborate** by sharing data, routing issues to specialists, and building comprehensive analyses. The result is **faster incident response**, **better root cause analysis**, and **more effective remediation** than manual operations.
