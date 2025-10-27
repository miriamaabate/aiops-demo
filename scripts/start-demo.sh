#!/bin/bash

echo "=========================================="
echo "  Autonomous Network Demo - Startup"
echo "=========================================="
echo ""

# Change to project directory
cd "$(dirname "$0")/.."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "✗ Docker is not running. Please start Docker Desktop."
    exit 1
fi

echo "✓ Docker is running"
echo ""

# Start Docker services
echo "Starting Docker services..."
docker-compose up -d

echo ""
echo "Waiting for services to be ready (30 seconds)..."
sleep 30

# Initialize databases
echo ""
echo "Initializing databases..."
python3 scripts/init-databases.py

echo ""
echo "=========================================="
echo "  Services Status"
echo "=========================================="
echo ""
echo "InfluxDB:    http://localhost:8086"
echo "Neo4j:       http://localhost:7474"
echo "Grafana:     http://localhost:3001 (admin/admin)"
echo "Prometheus:  http://localhost:9090"
echo ""
echo "=========================================="
echo "  Next Steps"
echo "=========================================="
echo ""
echo "1. Start metric collector:"
echo "   python3 collectors/metric_collector.py"
echo ""
echo "2. Start API server:"
echo "   python3 api/server.py"
echo ""
echo "3. Start dashboard:"
echo "   cd dashboard && npm start"
echo ""
echo "=========================================="
