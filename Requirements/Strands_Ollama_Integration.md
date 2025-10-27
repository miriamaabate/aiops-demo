# Strands + Ollama Integration Design

## Document Information
- **Version**: 1.0
- **Date**: October 27, 2025
- **Purpose**: Enhanced design using Amazon Strands framework with Ollama for local deployment
- **Based on**: Detailed_Design.md + Design_Clarifications.md + Strands_SDK_Summary.md

---

## 1. Architecture Overview with Strands

### 1.1 Why Strands + Ollama?

**Strands Benefits**:
- Lightweight, production-ready agent framework
- Native multi-agent support (Swarm pattern perfect for our use case)
- Built-in streaming, hooks, and observability
- Model-agnostic (easy switch between Ollama and Bedrock)
- Simple tool definition with `@tool` decorator

**Ollama Benefits**:
- Fully local deployment (no cloud dependencies)
- Free and open-source
- Easy model management
- Good performance on laptop hardware
- Multiple model options (Llama 3, Mistral, etc.)

### 1.2 Updated System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Laptop Deployment                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Ollama Service (localhost:11434)                      │    │
│  │  - Model: llama3:8b or mistral:7b                      │    │
│  │  - RAM: 8GB allocated                                  │    │
│  └────────────────────────────────────────────────────────┘    │
│                           ↕                                      │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Strands Agent System                                  │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐│    │
│  │  │ Master Agent │  │ Fixed Network│  │ Mobile       ││    │
│  │  │ (Swarm Entry)│  │ Agent        │  │ Network Agent││    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘│    │
│  │  ┌──────────────┐                                      │    │
│  │  │ Security     │  All using OllamaModel              │    │
│  │  │ Agent        │                                      │    │
│  │  └──────────────┘                                      │    │
│  └────────────────────────────────────────────────────────┘    │
│                           ↕                                      │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Network Tools (@tool decorated functions)             │    │
│  │  - get_node_metrics()                                  │    │
│  │  - get_topology()                                      │    │
│  │  - correlate_events()                                  │    │
│  │  - execute_action()                                    │    │
│  └────────────────────────────────────────────────────────┘    │
│                           ↕                                      │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Data Layer (InfluxDB, Neo4j, Redis, Kafka)           │    │
│  └────────────────────────────────────────────────────────┘    │
│                           ↕                                      │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Network Emulation (Containerlab)                      │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Ollama Setup and Configuration

### 2.1 Ollama Installation

**File**: `scripts/setup-ollama.sh`

```bash
#!/bin/bash

echo "Installing Ollama..."

# Install Ollama
curl -fsSL https://ollama.com/install.sh | sh

# Start Ollama service
ollama serve &

# Wait for service to start
sleep 5

# Pull recommended model for network operations
echo "Pulling Llama 3 8B model..."
ollama pull llama3:8b

# Alternative: Mistral 7B (faster, less accurate)
# ollama pull mistral:7b

# Verify installation
ollama list

echo "Ollama setup complete!"
echo "Service running at: http://localhost:11434"
```

### 2.2 Model Selection

**Recommended Models**:

| Model | Size | RAM | Speed | Accuracy | Use Case |
|-------|------|-----|-------|----------|----------|
| llama3:8b | 4.7GB | 8GB | Medium | High | Master agent, complex reasoning |
| mistral:7b | 4.1GB | 6GB | Fast | Medium | Domain agents, quick responses |
| llama3:70b | 40GB | 64GB | Slow | Very High | Production (not for laptop) |

**For Demo**: Use `llama3:8b` for all agents (balance of speed and quality)

### 2.3 Ollama Configuration

**File**: `config/ollama-config.yaml`

```yaml
ollama:
  host: "http://localhost:11434"
  
  models:
    master_agent: "llama3:8b"
    domain_agents: "llama3:8b"
    
  parameters:
    temperature: 0.3  # Lower for more deterministic responses
    num_ctx: 4096     # Context window size
    num_predict: 512  # Max tokens to generate
    top_p: 0.9
    top_k: 40
```

---

## 3. Strands Agent Implementation

### 3.1 Network Tools Definition

**File**: `agents/tools/network_tools.py`

```python
#!/usr/bin/env python3
"""
Network operation tools for Strands agents
"""

from strands import tool
from typing import Dict, List, Optional
import requests
import json

# API endpoint for backend services
API_BASE = "http://api:8000/api/v1"

@tool
def get_node_metrics(node_id: str, timerange: str = "5m") -> Dict:
    """Get current metrics for a network node.
    
    Args:
        node_id: The unique identifier of the network node
        timerange: Time range for metrics (e.g., "5m", "1h", "24h")
    
    Returns:
        Dictionary containing node metrics including CPU, memory, interfaces
    """
    try:
        response = requests.get(
            f"{API_BASE}/metrics/nodes/{node_id}",
            params={"timerange": timerange},
            timeout=5
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {
            "status": "error",
            "content": [{"text": f"Failed to get metrics: {str(e)}"}]
        }

@tool
def get_topology_info(node_id: str) -> Dict:
    """Get topology information for a network node.
    
    Args:
        node_id: The unique identifier of the network node
    
    Returns:
        Dictionary with node details, neighbors, and connections
    """
    try:
        response = requests.get(
            f"{API_BASE}/topology/nodes/{node_id}",
            timeout=5
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {
            "status": "error",
            "content": [{"text": f"Failed to get topology: {str(e)}"}]
        }

@tool
def get_correlated_events(node_id: str, time_window: int = 60) -> Dict:
    """Get events correlated with a specific node.
    
    Args:
        node_id: The unique identifier of the network node
        time_window: Time window in seconds to look for correlated events
    
    Returns:
        Dictionary with correlated events and root cause analysis
    """
    try:
        response = requests.get(
            f"{API_BASE}/correlation/node/{node_id}",
            params={"time_window": time_window},
            timeout=5
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {
            "status": "error",
            "content": [{"text": f"Failed to get correlations: {str(e)}"}]
        }

@tool
def get_alarms(severity: Optional[str] = None, limit: int = 10) -> Dict:
    """Get current network alarms.
    
    Args:
        severity: Filter by severity (critical, major, minor, warning)
        limit: Maximum number of alarms to return
    
    Returns:
        Dictionary with list of active alarms
    """
    try:
        params = {"limit": limit}
        if severity:
            params["severity"] = severity
        
        response = requests.get(
            f"{API_BASE}/alarms",
            params=params,
            timeout=5
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {
            "status": "error",
            "content": [{"text": f"Failed to get alarms: {str(e)}"}]
        }

@tool
def execute_network_action(
    action_type: str,
    target: str,
    parameters: Dict
) -> Dict:
    """Execute a network remediation action.
    
    Args:
        action_type: Type of action (reroute_traffic, interface_reset, 
                     failover, clear_bgp_session, etc.)
        target: Target node or link ID
        parameters: Action-specific parameters
    
    Returns:
        Dictionary with action execution result
    """
    try:
        response = requests.post(
            f"{API_BASE}/actions/execute",
            json={
                "action_type": action_type,
                "target": target,
                "parameters": parameters
            },
            timeout=10
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {
            "status": "error",
            "content": [{"text": f"Failed to execute action: {str(e)}"}]
        }

@tool
def request_action_approval(
    action_type: str,
    target: str,
    risk_level: str,
    justification: str
) -> Dict:
    """Request human approval for a high-risk action.
    
    Args:
        action_type: Type of action requiring approval
        target: Target node or link ID
        risk_level: Risk level (high, critical)
        justification: Explanation of why this action is needed
    
    Returns:
        Dictionary with approval request ID
    """
    try:
        response = requests.post(
            f"{API_BASE}/approvals",
            json={
                "action_type": action_type,
                "target": target,
                "risk_level": risk_level,
                "justification": justification
            },
            timeout=5
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {
            "status": "error",
            "content": [{"text": f"Failed to request approval: {str(e)}"}]
        }
```

### 3.2 Domain Agent Definitions

**File**: `agents/fixed_network_agent.py`

```python
#!/usr/bin/env python3
"""
Fixed Network Domain Agent using Strands
"""

from strands import Agent
from strands.models.ollama import OllamaModel
from agents.tools.network_tools import (
    get_node_metrics,
    get_topology_info,
    get_correlated_events,
    execute_network_action,
    request_action_approval
)

# Configure Ollama model
ollama_model = OllamaModel(
    host="http://localhost:11434",
    model_id="llama3:8b",
    params={
        "temperature": 0.3,
        "num_ctx": 4096,
        "num_predict": 512
    }
)

# Create Fixed Network Agent
fixed_network_agent = Agent(
    name="FixedNetworkAgent",
    model=ollama_model,
    system_prompt="""You are a Fixed Network Operations Specialist with expertise in:
- Core routers and routing protocols (BGP, OSPF, IS-IS)
- Backbone networks and MPLS
- Optical transport systems
- Access networks and aggregation

Your responsibilities:
1. Analyze network metrics and identify anomalies
2. Correlate events to find root causes
3. Recommend corrective actions for network issues
4. Assess risk of proposed actions

When analyzing issues:
- Check metrics from the last 5-15 minutes
- Look for correlated events across multiple nodes
- Consider topology dependencies
- Evaluate impact on services

When recommending actions:
- Explain your reasoning clearly
- Assess risk level (low/medium/high)
- Provide rollback plan if applicable
- Request approval for high-risk actions

Always use the available tools to gather information before making recommendations.
""",
    tools=[
        get_node_metrics,
        get_topology_info,
        get_correlated_events,
        execute_network_action,
        request_action_approval
    ]
)
```

**File**: `agents/mobile_network_agent.py`

```python
#!/usr/bin/env python3
"""
Mobile Network Domain Agent using Strands
"""

from strands import Agent
from strands.models.ollama import OllamaModel
from agents.tools.network_tools import (
    get_node_metrics,
    get_topology_info,
    get_correlated_events,
    execute_network_action
)

ollama_model = OllamaModel(
    host="http://localhost:11434",
    model_id="llama3:8b",
    params={"temperature": 0.3}
)

mobile_network_agent = Agent(
    name="MobileNetworkAgent",
    model=ollama_model,
    system_prompt="""You are a Mobile Network Operations Specialist with expertise in:
- Radio Access Network (RAN) - 4G/5G base stations
- Mobile core (EPC, 5GC)
- Handover and mobility management
- Backhaul connectivity

Your responsibilities:
1. Analyze mobile network KPIs (signal strength, throughput, sessions)
2. Identify RAN and core issues
3. Recommend actions for mobile network problems

Focus areas:
- Cell outages and coverage issues
- Handover failures
- Backhaul link problems
- Core element failures
- Session management issues

Use available tools to gather data before making recommendations.
""",
    tools=[
        get_node_metrics,
        get_topology_info,
        get_correlated_events,
        execute_network_action
    ]
)
```

**File**: `agents/security_agent.py`

```python
#!/usr/bin/env python3
"""
Security Domain Agent using Strands
"""

from strands import Agent
from strands.models.ollama import OllamaModel
from agents.tools.network_tools import (
    get_node_metrics,
    get_alarms,
    execute_network_action
)

ollama_model = OllamaModel(
    host="http://localhost:11434",
    model_id="llama3:8b",
    params={"temperature": 0.2}  # Lower temp for security decisions
)

security_agent = Agent(
    name="SecurityAgent",
    model=ollama_model,
    system_prompt="""You are a Network Security Specialist with expertise in:
- DDoS attack detection and mitigation
- Intrusion detection and prevention
- Firewall management
- Traffic anomaly analysis

Your responsibilities:
1. Detect security threats and attacks
2. Analyze traffic patterns for anomalies
3. Recommend mitigation actions
4. Execute security responses quickly

When detecting threats:
- Look for traffic spikes and unusual patterns
- Check for known attack signatures
- Assess impact on services
- Act quickly to mitigate

Security actions you can take:
- Rate limiting
- Traffic blocking
- ACL updates
- DDoS mitigation activation

Always prioritize service availability while maintaining security.
""",
    tools=[
        get_node_metrics,
        get_alarms,
        execute_network_action
    ]
)
```

### 3.3 Master Orchestrator Agent

**File**: `agents/master_agent.py`

```python
#!/usr/bin/env python3
"""
Master Orchestrator Agent using Strands
"""

from strands import Agent
from strands.models.ollama import OllamaModel
from agents.tools.network_tools import get_alarms, get_correlated_events

ollama_model = OllamaModel(
    host="http://localhost:11434",
    model_id="llama3:8b",
    params={
        "temperature": 0.4,  # Slightly higher for routing decisions
        "num_ctx": 4096
    }
)

master_agent = Agent(
    name="MasterOrchestrator",
    model=ollama_model,
    system_prompt="""You are the Master Network Operations Orchestrator.

Your role is to:
1. Receive network events and alarms
2. Perform initial triage and assessment
3. Determine which specialist agent should handle the issue
4. Coordinate responses across multiple domains

Available specialist agents:
- FixedNetworkAgent: Handles core, backbone, and access network issues
- MobileNetworkAgent: Handles RAN, mobile core, and mobility issues
- SecurityAgent: Handles security threats and attacks

Decision criteria:
- Fixed network issues: routing problems, link failures, optical issues
- Mobile network issues: cell outages, handover failures, backhaul problems
- Security issues: DDoS attacks, intrusions, traffic anomalies
- Multi-domain issues: coordinate multiple specialists

When you receive an event:
1. Gather initial information using available tools
2. Classify the issue type
3. Hand off to the appropriate specialist agent
4. Provide context about what you've learned

Be concise and decisive in your triage.
""",
    tools=[get_alarms, get_correlated_events]
)
```


### 3.4 Swarm Orchestration

**File**: `agents/swarm_orchestrator.py`

```python
#!/usr/bin/env python3
"""
Swarm-based multi-agent orchestration using Strands
"""

from strands.multiagent import Swarm
from agents.master_agent import master_agent
from agents.fixed_network_agent import fixed_network_agent
from agents.mobile_network_agent import mobile_network_agent
from agents.security_agent import security_agent
import logging

logger = logging.getLogger(__name__)

# Create the swarm with all agents
network_swarm = Swarm(
    agents=[
        master_agent,
        fixed_network_agent,
        mobile_network_agent,
        security_agent
    ],
    entry_agent=master_agent,
    max_handoffs=5,  # Limit agent handoffs
    max_iterations=10  # Limit total iterations
)

def process_network_event(event: dict) -> dict:
    """
    Process a network event using the agent swarm.
    
    Args:
        event: Network event dictionary with type, source, details
    
    Returns:
        Swarm result with recommendations and actions
    """
    logger.info(f"Processing event: {event['type']} from {event.get('source')}")
    
    # Format event as natural language for the master agent
    event_description = f"""
Network Event Detected:
- Type: {event['type']}
- Source: {event.get('source', {}).get('node_name', 'unknown')}
- Severity: {event.get('severity', 'unknown')}
- Timestamp: {event.get('timestamp')}
- Details: {event.get('details', {})}

Please analyze this event and coordinate the appropriate response.
"""
    
    # Execute swarm
    result = network_swarm(event_description)
    
    logger.info(f"Swarm completed: {result.status}")
    logger.info(f"Agents involved: {[str(node) for node in result.node_history]}")
    
    return {
        "status": result.status.value,
        "response": result.results,
        "agents_used": [str(node) for node in result.node_history],
        "execution_time": result.execution_time,
        "token_usage": {
            "input": result.usage.inputTokens,
            "output": result.usage.outputTokens,
            "total": result.usage.totalTokens
        }
    }

# Async version for Kafka integration
async def process_network_event_async(event: dict) -> dict:
    """Async version for event stream processing"""
    event_description = f"""
Network Event: {event['type']} from {event.get('source', {}).get('node_name')}
Severity: {event.get('severity')}
Details: {event.get('details', {})}
"""
    
    result = await network_swarm.invoke_async(event_description)
    
    return {
        "status": result.status.value,
        "response": result.results,
        "agents_used": [str(node) for node in result.node_history],
        "execution_time": result.execution_time
    }
```

---

## 4. Event Processing Integration

### 4.1 Kafka Consumer with Strands

**File**: `agents/event_processor.py`

```python
#!/usr/bin/env python3
"""
Kafka event processor using Strands agents
"""

from kafka import KafkaConsumer
import json
import asyncio
import logging
from agents.swarm_orchestrator import process_network_event_async

logger = logging.getLogger(__name__)

class NetworkEventProcessor:
    def __init__(self, kafka_broker: str = 'kafka:9092'):
        self.consumer = KafkaConsumer(
            'network-events',
            'normalized-data',
            bootstrap_servers=[kafka_broker],
            value_deserializer=lambda m: json.loads(m.decode('utf-8')),
            group_id='strands-agent-group',
            auto_offset_reset='latest'
        )
        logger.info("Event processor initialized")
    
    async def process_events(self):
        """Process events from Kafka using Strands agents"""
        logger.info("Starting event processing loop...")
        
        for message in self.consumer:
            try:
                event = message.value
                logger.info(f"Received event: {event.get('event_type')}")
                
                # Process with Strands swarm
                result = await process_network_event_async(event)
                
                logger.info(f"Event processed: {result['status']}")
                logger.info(f"Agents used: {result['agents_used']}")
                
                # Store result or trigger actions based on response
                if result['status'] == 'completed':
                    self._handle_completed_result(result)
                
            except Exception as e:
                logger.error(f"Error processing event: {e}", exc_info=True)
    
    def _handle_completed_result(self, result: dict):
        """Handle completed agent result"""
        # Extract actions from agent responses
        # Trigger execution or approval requests
        pass

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    processor = NetworkEventProcessor()
    asyncio.run(processor.process_events())
```

### 4.2 Streaming Responses

**File**: `agents/streaming_handler.py`

```python
#!/usr/bin/env python3
"""
Handle streaming responses from Strands agents
"""

from agents.fixed_network_agent import fixed_network_agent
import asyncio

async def stream_agent_response(query: str):
    """Stream agent response in real-time"""
    print(f"Query: {query}\n")
    print("Response: ", end="", flush=True)
    
    async for chunk in fixed_network_agent.async_stream(query):
        print(chunk, end="", flush=True)
    
    print("\n")

# Example usage
if __name__ == "__main__":
    query = "Analyze the current status of core-router-1"
    asyncio.run(stream_agent_response(query))
```

---

## 5. Observability and Monitoring

### 5.1 Strands Hooks for Logging

**File**: `agents/hooks/logging_hooks.py`

```python
#!/usr/bin/env python3
"""
Custom hooks for agent observability
"""

from strands.hooks import (
    HookProvider,
    HookRegistry,
    BeforeInvocationEvent,
    AfterInvocationEvent,
    BeforeToolCallEvent,
    AfterToolCallEvent,
    MessageAddedEvent
)
import logging
import time

logger = logging.getLogger(__name__)

class NetworkAgentHooks(HookProvider):
    """Hooks for monitoring network agent behavior"""
    
    def __init__(self):
        self.invocation_times = {}
        self.tool_calls = []
    
    def register_hooks(self, registry: HookRegistry, **kwargs):
        """Register all hooks"""
        registry.add_callback(BeforeInvocationEvent, self.on_before_invocation)
        registry.add_callback(AfterInvocationEvent, self.on_after_invocation)
        registry.add_callback(BeforeToolCallEvent, self.on_before_tool_call)
        registry.add_callback(AfterToolCallEvent, self.on_after_tool_call)
        registry.add_callback(MessageAddedEvent, self.on_message_added)
    
    def on_before_invocation(self, event: BeforeInvocationEvent):
        """Log agent invocation start"""
        agent_name = event.agent.name
        self.invocation_times[agent_name] = time.time()
        logger.info(f"[{agent_name}] Invocation started")
        logger.debug(f"[{agent_name}] Input: {event.input}")
    
    def on_after_invocation(self, event: AfterInvocationEvent):
        """Log agent invocation completion"""
        agent_name = event.agent.name
        duration = time.time() - self.invocation_times.get(agent_name, 0)
        
        logger.info(f"[{agent_name}] Invocation completed in {duration:.2f}s")
        logger.info(f"[{agent_name}] Token usage: {event.result.usage}")
    
    def on_before_tool_call(self, event: BeforeToolCallEvent):
        """Log tool execution start"""
        tool_name = event.tool_use.get('name')
        logger.info(f"Tool call: {tool_name}")
        logger.debug(f"Tool input: {event.tool_use.get('input')}")
    
    def on_after_tool_call(self, event: AfterToolCallEvent):
        """Log tool execution completion"""
        tool_name = event.tool_use.get('name')
        status = event.tool_result.get('status', 'unknown')
        logger.info(f"Tool completed: {tool_name} - {status}")
        
        self.tool_calls.append({
            'tool': tool_name,
            'status': status,
            'timestamp': time.time()
        })
    
    def on_message_added(self, event: MessageAddedEvent):
        """Log message additions"""
        role = event.message.get('role')
        logger.debug(f"Message added: {role}")
```

### 5.2 Metrics Collection

**File**: `agents/metrics.py`

```python
#!/usr/bin/env python3
"""
Collect metrics from Strands agents
"""

from prometheus_client import Counter, Histogram, Gauge
import time

# Agent metrics
agent_invocations = Counter(
    'agent_invocations_total',
    'Total agent invocations',
    ['agent_name', 'status']
)

agent_duration = Histogram(
    'agent_duration_seconds',
    'Agent invocation duration',
    ['agent_name']
)

tool_calls = Counter(
    'tool_calls_total',
    'Total tool calls',
    ['tool_name', 'status']
)

token_usage = Counter(
    'token_usage_total',
    'Total tokens used',
    ['agent_name', 'token_type']
)

active_agents = Gauge(
    'active_agents',
    'Number of currently active agents'
)

def track_agent_invocation(agent_name: str, duration: float, status: str, usage: dict):
    """Track agent invocation metrics"""
    agent_invocations.labels(agent_name=agent_name, status=status).inc()
    agent_duration.labels(agent_name=agent_name).observe(duration)
    
    if usage:
        token_usage.labels(
            agent_name=agent_name,
            token_type='input'
        ).inc(usage.get('inputTokens', 0))
        
        token_usage.labels(
            agent_name=agent_name,
            token_type='output'
        ).inc(usage.get('outputTokens', 0))

def track_tool_call(tool_name: str, status: str):
    """Track tool call metrics"""
    tool_calls.labels(tool_name=tool_name, status=status).inc()
```

---

## 6. Deployment Configuration

### 6.1 Updated Docker Compose

**File**: `docker-compose.yml` (additions)

```yaml
services:
  # Ollama service
  ollama:
    image: ollama/ollama:latest
    ports:
      - "11434:11434"
    volumes:
      - ollama-data:/root/.ollama
    environment:
      - OLLAMA_HOST=0.0.0.0
    networks:
      - application
    deploy:
      resources:
        limits:
          memory: 10G
        reservations:
          memory: 8G

  # Strands agents service
  strands-agents:
    build: ./agents
    environment:
      - OLLAMA_HOST=http://ollama:11434
      - API_URL=http://api:8000
      - KAFKA_BROKER=kafka:9092
    volumes:
      - ./agents:/app/agents
      - ./models:/app/models
    networks:
      - application
      - processing
    depends_on:
      - ollama
      - api
      - kafka
    command: python event_processor.py

volumes:
  ollama-data:
```

### 6.2 Dockerfile for Agents

**File**: `agents/Dockerfile`

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy agent code
COPY . .

# Install Strands
RUN pip install strands-agents

CMD ["python", "event_processor.py"]
```

### 6.3 Requirements

**File**: `agents/requirements.txt`

```
strands-agents>=0.1.0
kafka-python>=2.0.2
requests>=2.31.0
prometheus-client>=0.19.0
pydantic>=2.5.0
```

---

## 7. Testing with Ollama

### 7.1 Agent Testing Script

**File**: `tests/test_agents.py`

```python
#!/usr/bin/env python3
"""
Test Strands agents with Ollama
"""

import asyncio
from agents.fixed_network_agent import fixed_network_agent
from agents.swarm_orchestrator import network_swarm

async def test_single_agent():
    """Test single agent invocation"""
    print("Testing Fixed Network Agent...")
    
    query = "Check the status of core-router-1 and identify any issues"
    
    result = await fixed_network_agent.async_invoke(query)
    
    print(f"Status: {result.status}")
    print(f"Response: {result.content}")
    print(f"Token usage: {result.usage}")

async def test_swarm():
    """Test swarm orchestration"""
    print("\nTesting Agent Swarm...")
    
    event = """
    Network event detected:
    - Type: link_failure
    - Node: core-router-1
    - Link: core-r1 -> pe-r1
    - Severity: major
    
    Please analyze and recommend actions.
    """
    
    result = await network_swarm.invoke_async(event)
    
    print(f"Status: {result.status}")
    print(f"Agents used: {[str(n) for n in result.node_history]}")
    print(f"Execution time: {result.execution_time}ms")

if __name__ == "__main__":
    asyncio.run(test_single_agent())
    asyncio.run(test_swarm())
```

### 7.2 Performance Benchmarks

**Expected Performance with Ollama (llama3:8b)**:

| Metric | Value | Notes |
|--------|-------|-------|
| First token latency | 200-500ms | Time to first response |
| Token generation | 20-40 tokens/sec | On 8-core CPU |
| Memory usage | 6-8GB | Per model instance |
| Context window | 4096 tokens | Configurable |
| Concurrent requests | 1-2 | Limited by RAM |

---

## 8. Advantages of Strands + Ollama

### 8.1 vs Custom Implementation

| Aspect | Custom | Strands + Ollama |
|--------|--------|------------------|
| Development time | 2-3 weeks | 3-5 days |
| Code complexity | High | Low |
| Multi-agent support | Custom implementation | Built-in Swarm |
| Tool management | Manual | `@tool` decorator |
| Streaming | Custom | Built-in |
| Observability | Custom hooks | Built-in hooks |
| Model switching | Hard-coded | Config change |
| Testing | Complex | Simple |

### 8.2 Cost Comparison

| Deployment | Cost | Performance |
|------------|------|-------------|
| AWS Bedrock (Claude) | ~$3-5/1M tokens | Excellent |
| OpenAI GPT-4 | ~$10-30/1M tokens | Excellent |
| **Ollama (local)** | **$0** | **Good** |

### 8.3 Demo Benefits

- **No cloud dependencies**: Fully offline demo
- **No API costs**: Free inference
- **Fast iteration**: Instant model updates
- **Privacy**: All data stays local
- **Reproducible**: Same results every time

---

## 9. Implementation Checklist

### Phase 1: Setup (Day 1)
- [ ] Install Ollama
- [ ] Pull llama3:8b model
- [ ] Install Strands (`pip install strands-agents`)
- [ ] Test Ollama connectivity

### Phase 2: Tools (Day 1-2)
- [ ] Implement network tools with `@tool`
- [ ] Test tools individually
- [ ] Integrate with API backend

### Phase 3: Agents (Day 2-3)
- [ ] Create domain agents (fixed, mobile, security)
- [ ] Create master orchestrator
- [ ] Test individual agents

### Phase 4: Swarm (Day 3-4)
- [ ] Implement swarm orchestration
- [ ] Test agent handoffs
- [ ] Verify multi-agent coordination

### Phase 5: Integration (Day 4-5)
- [ ] Integrate with Kafka
- [ ] Add hooks for observability
- [ ] Implement streaming responses

### Phase 6: Testing (Day 5)
- [ ] Test all demo scenarios
- [ ] Measure performance
- [ ] Optimize prompts

---

## 10. Migration from Custom to Strands

### 10.1 Code Comparison

**Before (Custom)**:
```python
class FixedNetworkAgent:
    def __init__(self):
        self.model = load_model()
        self.tools = register_tools()
    
    def analyze(self, event):
        # Custom agent loop
        # Custom tool calling
        # Custom error handling
        pass
```

**After (Strands)**:
```python
from strands import Agent
from strands.models.ollama import OllamaModel

fixed_network_agent = Agent(
    model=OllamaModel(host="http://localhost:11434", model_id="llama3:8b"),
    system_prompt="You are a network specialist...",
    tools=[get_metrics, get_topology, execute_action]
)
```

**Lines of Code**:
- Custom implementation: ~2000 lines
- Strands implementation: ~500 lines
- **Reduction: 75%**

---

**End of Strands + Ollama Integration Design**
