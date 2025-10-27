# Amazon Strands SDK - Expert Summary

## Document Information
- **Version**: 1.0
- **Date**: October 27, 2025
- **SDK Version**: Latest from GitHub (strands-agents/sdk-python)
- **Purpose**: Expert knowledge summary for implementing autonomous network agents

---

## 1. Strands Overview

### 1.1 What is Strands?

**Strands Agents** is a lightweight, model-driven SDK for building AI agents in Python. It provides:
- Simple agent loop that "just works"
- Model-agnostic architecture (Bedrock, Anthropic, OpenAI, Ollama, etc.)
- Native MCP (Model Context Protocol) support
- Multi-agent systems (Swarm, Graph patterns)
- Streaming support
- Production-ready deployment

### 1.2 Core Philosophy

- **Lightweight**: Minimal abstraction, maximum flexibility
- **Model-Driven**: Let the LLM decide when to use tools
- **Python-First**: Decorators and native Python functions as tools
- **Production-Ready**: Built for deployment, not just prototyping

---

## 2. Core Concepts

### 2.1 Agent

The `Agent` class is the primary interface:

```python
from strands import Agent

# Basic agent
agent = Agent()
response = agent("What is 2+2?")

# Agent with tools
from strands import tool

@tool
def calculate(expression: str) -> float:
    """Evaluate a mathematical expression."""
    return eval(expression)

agent = Agent(tools=[calculate])
response = agent("What is the square root of 144?")
```

**Key Features**:
- Natural language invocation: `agent("message")`
- Direct tool calling: `agent.tool.tool_name(param="value")`
- Async support: `await agent.async_invoke("message")`
- Streaming: `for chunk in agent.stream("message")`

### 2.2 Tools

Tools are Python functions decorated with `@tool`:

```python
from strands import tool

@tool
def get_network_status(node_id: str) -> dict:
    """Get the current status of a network node.
    
    Args:
        node_id: The unique identifier of the network node
        
    Returns:
        Dictionary containing node status information
    """
    # Implementation
    return {"node_id": node_id, "status": "up", "cpu": 45.2}
```

**Tool Features**:
- Docstring becomes tool description for LLM
- Type hints define parameters
- Automatic schema generation
- Hot reloading from directory

**Hot Reloading**:
```python
# Agent watches ./tools/ directory for changes
agent = Agent(load_tools_from_directory=True)
```

### 2.3 Model Providers

Strands supports multiple model providers:

```python
from strands import Agent
from strands.models import BedrockModel
from strands.models.ollama import OllamaModel
from strands.models.openai import OpenAIModel

# Amazon Bedrock (default)
bedrock_model = BedrockModel(
    model_id="us.amazon.nova-pro-v1:0",
    temperature=0.3,
    streaming=True
)
agent = Agent(model=bedrock_model)

# Ollama (local)
ollama_model = OllamaModel(
    host="http://localhost:11434",
    model_id="llama3"
)
agent = Agent(model=ollama_model)

# OpenAI
openai_model = OpenAIModel(
    model_id="gpt-4",
    api_key="your-key"
)
agent = Agent(model=openai_model)
```

**Supported Providers**:
- Amazon Bedrock
- Anthropic
- OpenAI
- Ollama
- Gemini
- LiteLLM
- Cohere
- MistralAI
- Writer
- SageMaker
- llama.cpp
- LlamaAPI
- Custom providers

---

## 3. Multi-Agent Systems

### 3.1 Swarm Pattern

**Swarm** enables dynamic agent handoffs:

```python
from strands import Agent
from strands.multiagent import Swarm

# Create specialized agents
triage_agent = Agent(
    system_prompt="You triage network issues and route to specialists"
)

network_agent = Agent(
    system_prompt="You handle network connectivity issues",
    tools=[diagnose_network, fix_routing]
)

security_agent = Agent(
    system_prompt="You handle security incidents",
    tools=[check_firewall, block_ip]
)

# Create swarm
swarm = Swarm(
    agents=[triage_agent, network_agent, security_agent],
    entry_agent=triage_agent
)

# Execute
result = swarm("We're seeing high latency on core-router-1")
```

**Swarm Features**:
- Dynamic agent selection
- Context preservation across handoffs
- Automatic routing based on agent capabilities

### 3.2 Graph Pattern

**GraphBuilder** creates structured multi-agent workflows:

```python
from strands import Agent
from strands.multiagent.graph import GraphBuilder

# Create agents
detector = Agent(
    system_prompt="Detect network anomalies",
    tools=[analyze_metrics]
)

classifier = Agent(
    system_prompt="Classify detected issues",
    tools=[classify_alarm]
)

resolver = Agent(
    system_prompt="Recommend resolution actions",
    tools=[generate_action]
)

# Build graph
builder = GraphBuilder()
builder.add_node(detector, "detector")
builder.add_node(classifier, "classifier")
builder.add_node(resolver, "resolver")

builder.add_edge("detector", "classifier")
builder.add_edge("classifier", "resolver")
builder.set_entry_point("detector")

graph = builder.build()

# Execute
result = graph("Analyze recent network metrics")
```

**Graph Features**:
- Sequential workflows
- Parallel execution
- Conditional branching
- Nested graphs

---

## 4. Advanced Features

### 4.1 Conversation Management

Control conversation history:

```python
from strands import Agent
from strands.agent import (
    SlidingWindowConversationManager,
    SummarizingConversationManager
)

# Sliding window (keep last N messages)
agent = Agent(
    conversation_manager=SlidingWindowConversationManager(window_size=10)
)

# Summarizing (compress old messages)
agent = Agent(
    conversation_manager=SummarizingConversationManager(
        max_messages=20,
        summarize_threshold=15
    )
)
```

### 4.2 Streaming

Stream responses in real-time:

```python
from strands import Agent

agent = Agent(streaming=True)

# Sync streaming
for chunk in agent.stream("Explain network routing"):
    print(chunk, end="", flush=True)

# Async streaming
async for chunk in agent.async_stream("Explain network routing"):
    print(chunk, end="", flush=True)
```

### 4.3 Hooks and Events

Monitor agent behavior:

```python
from strands import Agent
from strands.hooks import (
    HookProvider,
    BeforeInvocationEvent,
    AfterInvocationEvent,
    MessageAddedEvent
)

class NetworkMonitorHook(HookProvider):
    def on_before_invocation(self, event: BeforeInvocationEvent):
        print(f"Agent invoked: {event.input}")
    
    def on_after_invocation(self, event: AfterInvocationEvent):
        print(f"Agent completed: {event.result}")
    
    def on_message_added(self, event: MessageAddedEvent):
        print(f"Message: {event.message}")

agent = Agent(hooks=[NetworkMonitorHook()])
```

**Available Events**:
- `AgentInitializedEvent`
- `BeforeInvocationEvent`
- `AfterInvocationEvent`
- `BeforeModelCallEvent`
- `AfterModelCallEvent`
- `MessageAddedEvent`
- `ToolExecutionStartedEvent`
- `ToolExecutionCompletedEvent`

### 4.4 MCP (Model Context Protocol)

Integrate MCP servers for external tools:

```python
from strands import Agent
from strands.tools.mcp import MCPClient
from mcp import stdio_client, StdioServerParameters

# Connect to MCP server
mcp_client = MCPClient(
    lambda: stdio_client(
        StdioServerParameters(
            command="uvx",
            args=["awslabs.aws-documentation-mcp-server@latest"]
        )
    )
)

with mcp_client:
    agent = Agent(tools=mcp_client.list_tools_sync())
    response = agent("Tell me about Amazon Bedrock")
```

### 4.5 Structured Output

Get structured responses:

```python
from strands import Agent
from pydantic import BaseModel

class NetworkStatus(BaseModel):
    node_id: str
    status: str
    cpu_percent: float
    memory_percent: float

agent = Agent()
result = agent.structured_output(
    "Get status of core-router-1",
    output_schema=NetworkStatus
)

# result is a NetworkStatus object
print(result.cpu_percent)
```

---

## 5. Production Features

### 5.1 Session Management

Persist conversations:

```python
from strands import Agent
from strands.session import SessionManager

session_manager = SessionManager(storage_path="./sessions")

agent = Agent(session_manager=session_manager)

# Sessions are automatically saved and restored
response = agent("Remember this: network-id-12345")
```

### 5.2 Error Handling

```python
from strands import Agent
from strands.types.exceptions import ContextWindowOverflowException

agent = Agent()

try:
    response = agent("Very long input...")
except ContextWindowOverflowException as e:
    print(f"Context window exceeded: {e}")
    # Handle by summarizing or truncating
```

### 5.3 Telemetry

Built-in OpenTelemetry support:

```python
from strands import Agent
from opentelemetry import trace

# Telemetry is automatically enabled
agent = Agent()

# Traces include:
# - Agent invocations
# - Model calls
# - Tool executions
# - Timing information
```

### 5.4 Concurrent Tool Execution

Execute multiple tools in parallel:

```python
from strands import Agent
from strands.tools.executors import ConcurrentToolExecutor

agent = Agent(
    tool_executor=ConcurrentToolExecutor(max_workers=5)
)

# Tools will be executed concurrently when possible
```

---

## 6. Integration with Network Demo

### 6.1 Recommended Architecture

```python
from strands import Agent, tool
from strands.multiagent import Swarm
from strands.models import BedrockModel

# Define network tools
@tool
def get_node_metrics(node_id: str) -> dict:
    """Get current metrics for a network node."""
    # Query InfluxDB
    return metrics

@tool
def get_topology(node_id: str) -> dict:
    """Get topology information for a node."""
    # Query Neo4j
    return topology

@tool
def execute_action(action_type: str, target: str, params: dict) -> dict:
    """Execute a network action."""
    # Execute via API
    return result

# Create domain agents
fixed_network_agent = Agent(
    model=BedrockModel(model_id="us.amazon.nova-pro-v1:0"),
    system_prompt="""You are a fixed network specialist. 
    You handle issues related to core routers, backbone links, and access networks.
    Analyze metrics, identify root causes, and recommend actions.""",
    tools=[get_node_metrics, get_topology, execute_action]
)

mobile_network_agent = Agent(
    model=BedrockModel(model_id="us.amazon.nova-pro-v1:0"),
    system_prompt="""You are a mobile network specialist.
    You handle issues related to base stations, mobile core, and RAN.""",
    tools=[get_node_metrics, get_topology, execute_action]
)

security_agent = Agent(
    model=BedrockModel(model_id="us.amazon.nova-pro-v1:0"),
    system_prompt="""You are a security specialist.
    You handle DDoS attacks, intrusions, and security incidents.""",
    tools=[get_node_metrics, execute_action]
)

# Create master orchestrator
master_agent = Agent(
    model=BedrockModel(model_id="us.amazon.nova-pro-v1:0"),
    system_prompt="""You are the master network orchestrator.
    Analyze events, determine which specialist to consult, and coordinate responses."""
)

# Create swarm
swarm = Swarm(
    agents=[master_agent, fixed_network_agent, mobile_network_agent, security_agent],
    entry_agent=master_agent
)

# Process event
event = {
    "type": "link_failure",
    "node": "core-router-1",
    "severity": "major"
}

result = swarm(f"Handle this network event: {event}")
```

### 6.2 Event Processing Pattern

```python
from kafka import KafkaConsumer
import json

consumer = KafkaConsumer(
    'network-events',
    bootstrap_servers=['kafka:9092'],
    value_deserializer=lambda m: json.loads(m.decode('utf-8'))
)

for message in consumer:
    event = message.value
    
    # Process with Strands agent
    result = swarm(f"Analyze and handle: {json.dumps(event)}")
    
    # Extract action from result
    if result.requires_action:
        execute_action(result.recommended_action)
```

### 6.3 Approval Workflow

```python
from strands import Agent

approval_agent = Agent(
    system_prompt="""You assess risk of network actions.
    Return 'APPROVE' for low-risk actions, 'ESCALATE' for high-risk."""
)

def process_with_approval(event):
    # Analyze event
    analysis = fixed_network_agent(f"Analyze: {event}")
    
    # Get risk assessment
    risk_assessment = approval_agent(
        f"Assess risk of this action: {analysis.recommended_action}"
    )
    
    if "APPROVE" in risk_assessment.content:
        # Execute automatically
        execute_action(analysis.recommended_action)
    else:
        # Request human approval
        request_human_approval(analysis.recommended_action)
```

---

## 7. Best Practices

### 7.1 Tool Design

**DO**:
- Use clear, descriptive docstrings
- Include type hints
- Return structured data (dicts, Pydantic models)
- Handle errors gracefully

**DON'T**:
- Make tools too complex
- Return unstructured text
- Perform long-running operations without streaming

### 7.2 System Prompts

**Effective System Prompts**:
```python
system_prompt = """You are a network operations specialist.

Your responsibilities:
1. Analyze network metrics and events
2. Identify root causes of issues
3. Recommend corrective actions
4. Assess risk of proposed actions

When analyzing issues:
- Check metrics from the last 15 minutes
- Look for correlated events
- Consider topology dependencies
- Evaluate impact on services

When recommending actions:
- Explain your reasoning
- Assess risk level (low/medium/high)
- Provide rollback plan
- Estimate execution time
"""
```

### 7.3 Error Handling

```python
from strands import Agent
from strands.types.exceptions import ContextWindowOverflowException

agent = Agent()

try:
    result = agent(user_input)
except ContextWindowOverflowException:
    # Summarize conversation
    agent.conversation_manager.summarize()
    result = agent(user_input)
except Exception as e:
    logger.error(f"Agent error: {e}")
    # Fallback to rule-based system
```

### 7.4 Performance Optimization

```python
# Use concurrent tool execution
from strands.tools.executors import ConcurrentToolExecutor

agent = Agent(
    tool_executor=ConcurrentToolExecutor(max_workers=5)
)

# Use streaming for long responses
agent = Agent(streaming=True)

# Use lighter models for simple tasks
from strands.models import BedrockModel

fast_agent = Agent(
    model=BedrockModel(model_id="us.amazon.nova-lite-v1:0")
)
```

---

## 8. Key Differences from Other Frameworks

### vs LangChain
- **Simpler**: Less abstraction, more direct
- **Model-Driven**: LLM decides tool usage
- **Production-First**: Built for deployment

### vs CrewAI
- **More Flexible**: Not opinionated about agent roles
- **Lighter**: Minimal dependencies
- **Graph Support**: Structured workflows

### vs AutoGen
- **Simpler API**: Less configuration
- **Better Streaming**: Native support
- **MCP Native**: Built-in MCP support

---

## 9. Implementation Checklist for Network Demo

- [ ] Install Strands: `pip install strands-agents`
- [ ] Define network tools (@tool decorators)
- [ ] Create domain-specific agents (fixed, mobile, security)
- [ ] Implement master orchestrator agent
- [ ] Set up Swarm or Graph pattern
- [ ] Integrate with Kafka for event processing
- [ ] Add approval workflow
- [ ] Implement hooks for observability
- [ ] Add session management for persistence
- [ ] Configure streaming for real-time updates
- [ ] Set up error handling and fallbacks
- [ ] Add telemetry integration
- [ ] Test with demo scenarios

---

## 10. Quick Reference

### Installation
```bash
pip install strands-agents strands-agents-tools
```

### Basic Agent
```python
from strands import Agent
agent = Agent()
response = agent("Hello")
```

### Agent with Tools
```python
from strands import Agent, tool

@tool
def my_tool(param: str) -> str:
    """Tool description."""
    return result

agent = Agent(tools=[my_tool])
```

### Multi-Agent Swarm
```python
from strands.multiagent import Swarm

swarm = Swarm(agents=[agent1, agent2], entry_agent=agent1)
result = swarm("input")
```

### Streaming
```python
for chunk in agent.stream("input"):
    print(chunk, end="")
```

### Async
```python
result = await agent.async_invoke("input")
```

---

**End of Strands SDK Summary**
