#!/bin/bash

echo "=== Database Health Check ==="
echo ""

# Check InfluxDB
echo -n "InfluxDB (8086): "
if curl -s http://localhost:8086/health > /dev/null 2>&1; then
    echo "✓ Healthy"
else
    echo "✗ Not responding"
fi

# Check Neo4j
echo -n "Neo4j (7474): "
if curl -s http://localhost:7474 > /dev/null 2>&1; then
    echo "✓ Healthy"
else
    echo "✗ Not responding"
fi

# Check Redis
echo -n "Redis (6379): "
if redis-cli -h localhost -p 6379 ping > /dev/null 2>&1; then
    echo "✓ Healthy"
else
    echo "✗ Not responding"
fi

# Check Kafka
echo -n "Kafka (9092): "
if nc -z localhost 9092 > /dev/null 2>&1; then
    echo "✓ Healthy"
else
    echo "✗ Not responding"
fi

echo ""
echo "=== Health Check Complete ==="
