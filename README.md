# Autonomous Network Management Demo

AI-powered autonomous network management system using Amazon Strands framework, Ollama (local LLM), and real-time network simulation.

## 🎯 Features

- **60-node network simulation** with core, backbone, access, and mobile layers
- **AI-powered agents** using Ollama (llama3:8b) for intelligent alarm analysis
- **Multi-agent swarm** with domain specialists (Fixed Network, Mobile, Security)
- **Real-time metrics collection** with InfluxDB time-series storage
- **Graph-based topology** using Neo4j for network relationships
- **Event correlation** across multiple network domains
- **Self-healing recommendations** with automated action execution
- **Modern React dashboard** with D3.js network visualization
- **WebSocket real-time updates** for live monitoring

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    React Dashboard                       │
│              (D3.js Topology + Real-time UI)            │
└────────────────────┬────────────────────────────────────┘
                     │ WebSocket + REST API
┌────────────────────▼────────────────────────────────────┐
│                  FastAPI Gateway                         │
│           (REST + WebSocket endpoints)                   │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│              AI Agent Swarm                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐             │
│  │  Master  │  │  Fixed   │  │  Mobile  │             │
│  │  Agent   │  │  Network │  │  Network │             │
│  └──────────┘  └──────────┘  └──────────┘             │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│              Ollama LLM Service                          │
│                (llama3:8b model)                         │
└──────────────────────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│            Data Layer (Docker)                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐             │
│  │ InfluxDB │  │  Neo4j   │  │  Redis   │             │
│  │ (Metrics)│  │(Topology)│  │ (Cache)  │             │
│  └──────────┘  └──────────┘  └──────────┘             │
└──────────────────────────────────────────────────────────┘
```

## 📋 Prerequisites

- **Docker Desktop** (for databases)
- **Python 3.9+** (for backend services)
- **Node.js 18+** (for React dashboard)
- **Ollama** (for AI agents) - Optional, system works in rule-based mode without it

## 🚀 Quick Start

### 1. Start Infrastructure

```bash
# Start Docker services (InfluxDB, Neo4j, Redis, Kafka, Prometheus, Grafana)
./scripts/start-demo.sh
```

This will:
- Start all Docker containers
- Wait for services to be ready
- Initialize databases with constraints and indexes

### 2. Generate Network Topology

```bash
# Generate 60-node network topology
python3 topology/generator.py
```

### 3. Start Metric Collector

```bash
# Collect metrics every 10 seconds
python3 collectors/metric_collector.py
```

This service:
- Loads network topology into Neo4j
- Simulates realistic metric variations
- Writes metrics to InfluxDB
- Publishes alarms to Kafka
- Caches latest metrics in Redis

### 4. Start API Server

```bash
# Start FastAPI server on port 8000
python3 api/server.py
```

API endpoints:
- `GET /health` - Health check
- `GET /api/v1/topology` - Network topology
- `GET /api/v1/metrics/{node_id}` - Node metrics
- `POST /api/v1/alarms/analyze` - Analyze alarm with AI
- `POST /api/v1/actions/execute` - Execute network action
- `WS /ws` - WebSocket for real-time updates

### 5. Start Dashboard

```bash
cd dashboard
npm start
```

Dashboard opens at: http://localhost:3000

### 6. (Optional) Setup Ollama for AI Agents

```bash
# Install and setup Ollama
./scripts/setup-ollama.sh
```

This will:
- Install Ollama
- Download llama3:8b model (4.7GB)
- Start Ollama service on port 11434

**Note**: System works in rule-based mode without Ollama. AI agents provide enhanced natural language analysis when Ollama is available.

## 📊 Dashboard Features

### Network Topology View
- **Interactive D3.js visualization** with zoom and pan
- **Color-coded nodes** (green=normal, orange=warning, red=critical)
- **Real-time status updates** every 10 seconds
- **Click nodes** to view detailed metrics

### Metrics Panel
- **CPU, Memory, Bandwidth** gauges with thresholds
- **Historical trends** and statistics
- **Quick actions** (Monitor, Reroute, Restart)
- **Node details** (type, region, IP)

### Alarm Panel
- **AI-powered analysis** with domain routing
- **Event correlation** across multiple nodes
- **Root cause analysis** from agents
- **Recommended actions** with one-click execution

### Stats Overview
- **Network health** distribution
- **Status breakdown** (normal/warning/critical)
- **Real-time counters** for all node states

## 🔧 Configuration

Edit `config/config.yaml`:

```yaml
ollama:
  host: "http://localhost:11434"
  model: "llama3:8b"

influxdb:
  url: "http://localhost:8086"
  bucket: "network_metrics"

neo4j:
  uri: "bolt://localhost:7687"
  password: "demo-password"

network:
  simulation:
    nodes: 60
    update_interval: 10
    fault_probability: 0.05  # 5% chance of anomaly per update
```

## 🧪 Testing the System

### 1. View Network Topology
- Open dashboard at http://localhost:3000
- See 60 nodes organized in layers (core, backbone, access, mobile)
- Nodes update color based on real-time metrics

### 2. Monitor Metrics
- Click any node to view detailed metrics
- Watch CPU/Memory gauges update every 10 seconds
- Observe metric variations and occasional spikes

### 3. Trigger Alarms
- Wait for nodes to exceed thresholds (CPU>80%, Memory>75%)
- Alarms appear automatically in the Alarm Panel
- Click alarm to see AI analysis and recommendations

### 4. Execute Actions
- Click "Execute" button on recommended actions
- Or use quick action buttons in Metrics Panel
- Actions are logged and broadcast via WebSocket

### 5. Test AI Agents (if Ollama installed)
```bash
# Test agent swarm
python3 agents/network_agents.py
```

## 📁 Project Structure

```
Reply/
├── agents/              # AI agents and tools
│   ├── network_agents.py   # Strands agent implementation
│   └── tools.py            # Network operation tools
├── api/                 # FastAPI server
│   └── server.py           # REST + WebSocket API
├── collectors/          # Data collection
│   └── metric_collector.py # Metrics collection service
├── common/              # Shared utilities
│   ├── config.py           # Configuration management
│   └── db_clients.py       # Database clients
├── config/              # Configuration files
│   ├── config.yaml         # Main configuration
│   └── prometheus.yml      # Prometheus config
├── dashboard/           # React frontend
│   └── src/
│       ├── App.js          # Main application
│       └── components/     # React components
├── models/              # ML models
│   └── anomaly_detector.py # Rule-based detector
├── scripts/             # Utility scripts
│   ├── start-demo.sh       # Main startup script
│   ├── setup-ollama.sh     # Ollama setup
│   └── init-databases.py   # Database initialization
├── topology/            # Network topology
│   ├── generator.py        # Topology generator
│   └── topology.json       # Generated topology
├── docker-compose.yml   # Docker services
└── requirements.txt     # Python dependencies
```

## 🔍 Monitoring & Observability

### Grafana Dashboards
- URL: http://localhost:3001
- Credentials: admin/admin
- Pre-configured for Prometheus metrics

### Prometheus
- URL: http://localhost:9090
- Scrapes API and collector metrics

### InfluxDB UI
- URL: http://localhost:8086
- View time-series metrics directly

### Neo4j Browser
- URL: http://localhost:7474
- Explore network topology graph

## 🛠️ Troubleshooting

### Services Not Starting
```bash
# Check Docker status
docker ps

# View logs
docker-compose logs influxdb
docker-compose logs neo4j

# Restart services
docker-compose restart
```

### Database Connection Errors
```bash
# Check database health
./scripts/check-db-health.sh

# Reinitialize databases
python3 scripts/init-databases.py
```

### Ollama Not Working
```bash
# Check Ollama status
ollama list

# Restart Ollama
pkill ollama
ollama serve &

# Test model
ollama run llama3:8b "test"
```

### Dashboard Not Loading
```bash
# Check API server
curl http://localhost:8000/health

# Check WebSocket
wscat -c ws://localhost:8000/ws

# Rebuild dashboard
cd dashboard
rm -rf node_modules
npm install
npm start
```

## 📈 Performance

- **Metric Collection**: 10-second intervals
- **Dashboard Updates**: Real-time via WebSocket
- **AI Analysis**: 2-5 seconds per alarm (with Ollama)
- **Rule-based Analysis**: <100ms per alarm
- **Memory Usage**: ~2GB (with all services)
- **CPU Usage**: ~20-30% (during active simulation)

## 🎓 Key Concepts

### Multi-Agent Swarm
- **Master Agent**: Triages alarms to domain specialists
- **Fixed Network Agent**: Handles core/backbone/access issues
- **Mobile Network Agent**: Handles RAN and packet core
- **Security Agent**: Handles security events

### Event Correlation
- **Intra-domain**: Within same network layer
- **Inter-domain**: Across different layers
- **Topology-aware**: Uses Neo4j graph relationships

### Self-Healing
- **Monitor**: Increase monitoring frequency
- **Reroute**: Redirect traffic away from node
- **Restart**: Restart node to clear resources
- **Isolate**: Isolate node for investigation

## 📝 License

This is a demonstration project for educational purposes.

## 🤝 Contributing

This is a demo project. For production use, consider:
- Adding authentication and authorization
- Implementing proper error handling
- Adding comprehensive test coverage
- Using production-grade ML models
- Implementing proper logging and monitoring
- Adding data persistence and backup strategies

## 📧 Support

For issues or questions, refer to the design documents in the `Requirements/` directory.
