# Quick Start Guide

## Prerequisites Check

```bash
# Check Docker
docker --version

# Check Python
python3 --version

# Check Node.js
node --version
npm --version
```

## Step-by-Step Setup

### 1. Start Docker Services (2 minutes)

```bash
cd /Users/asampiet/projects/Reply
./scripts/start-demo.sh
```

Wait for message: "Services Status" with all URLs listed.

### 2. Verify Services

```bash
# Check all services are running
docker ps

# Should see: influxdb, neo4j, redis, kafka, zookeeper, prometheus, grafana
```

### 3. Start Metric Collector (Terminal 1)

```bash
cd /Users/asampiet/projects/Reply
python3 collectors/metric_collector.py
```

You should see:
```
✓ Topology loaded: 60 nodes, 91 links
✓ Topology initialized in Neo4j
Metric Collector Started
```

### 4. Start API Server (Terminal 2)

```bash
cd /Users/asampiet/projects/Reply
python3 api/server.py
```

You should see:
```
INFO:     Uvicorn running on http://0.0.0.0:8000
```

### 5. Start Dashboard (Terminal 3)

```bash
cd /Users/asampiet/projects/Reply/dashboard
npm start
```

Browser will open automatically at: http://localhost:3000

## What You Should See

### Dashboard (http://localhost:3000)
- **Header**: Total nodes count and status distribution
- **Left Panel**: Network overview stats and alarm panel
- **Center**: Interactive network topology with colored nodes
- **Right Panel**: Node metrics (click a node to see details)

### Initial State
- Most nodes will be **green** (normal)
- Some nodes may be **orange** (warning) or **red** (critical)
- Metrics update every 10 seconds
- Click any node to see detailed metrics

## Testing the System

### Test 1: View Topology
1. Look at the center panel
2. Zoom in/out with mouse wheel
3. Drag to pan around
4. Click any node to select it

### Test 2: Monitor Metrics
1. Click a node in the topology
2. Right panel shows CPU, Memory, Bandwidth
3. Watch values update every 10 seconds
4. Color bars show utilization levels

### Test 3: Observe Alarms
1. Wait for nodes to exceed thresholds
2. Alarms appear in left panel
3. Click an alarm to expand details
4. See AI analysis and recommendations

### Test 4: Execute Actions
1. Select a node with warning/critical status
2. Click action buttons in right panel:
   - **Monitor**: Increase monitoring
   - **Reroute**: Redirect traffic
   - **Restart**: Restart node
3. Action confirmation appears

## Optional: Enable AI Agents

### Install Ollama (5-10 minutes)

```bash
cd /Users/asampiet/projects/Reply
./scripts/setup-ollama.sh
```

This downloads llama3:8b model (4.7GB).

### Restart API Server
Stop the API server (Ctrl+C) and restart:

```bash
python3 api/server.py
```

Now alarms will use AI analysis instead of rule-based.

## Troubleshooting

### Problem: Docker services won't start
```bash
# Check Docker is running
docker info

# Restart Docker Desktop
# Then run: ./scripts/start-demo.sh
```

### Problem: Port already in use
```bash
# Check what's using the port
lsof -i :8000  # API port
lsof -i :3000  # Dashboard port

# Kill the process or change port in config/config.yaml
```

### Problem: Collector can't connect to databases
```bash
# Wait 30 seconds for services to fully start
# Then check health:
./scripts/check-db-health.sh

# If still failing, reinitialize:
python3 scripts/init-databases.py
```

### Problem: Dashboard shows no data
```bash
# Check API is running:
curl http://localhost:8000/health

# Check collector is running (should see log output)
# Check browser console for errors (F12)
```

### Problem: Topology not generated
```bash
# Generate topology manually:
python3 topology/generator.py

# Should create: topology/topology.json
```

## Stopping the Demo

### Stop All Services
```bash
# Stop Python services (Ctrl+C in each terminal)
# Stop Docker services:
docker-compose down

# Or keep data:
docker-compose stop
```

### Clean Restart
```bash
# Remove all data and restart fresh:
docker-compose down -v
./scripts/start-demo.sh
python3 topology/generator.py
```

## Accessing Other Services

### Grafana (Dashboards)
- URL: http://localhost:3001
- User: admin
- Pass: admin

### Prometheus (Metrics)
- URL: http://localhost:9090

### InfluxDB (Time-series)
- URL: http://localhost:8086

### Neo4j (Graph)
- URL: http://localhost:7474
- User: neo4j
- Pass: demo-password

## Next Steps

1. **Explore the topology**: Click different nodes
2. **Watch metrics change**: Observe real-time updates
3. **Trigger alarms**: Wait for high utilization
4. **Execute actions**: Test remediation
5. **Enable AI**: Install Ollama for enhanced analysis

## Support

- Check `README.md` for detailed documentation
- Check `IMPLEMENTATION_SUMMARY.md` for technical details
- Check logs in each terminal for error messages

## Success Criteria

✅ Docker services running (7 containers)
✅ Collector showing metric collection logs
✅ API server responding on port 8000
✅ Dashboard loaded in browser
✅ Topology visible with colored nodes
✅ Metrics updating every 10 seconds
✅ Can click nodes and see details

**You're ready to demo!** 🎉
