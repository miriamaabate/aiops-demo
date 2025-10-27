#!/bin/bash

echo "=========================================="
echo "  Installation Verification"
echo "=========================================="
echo ""

ERRORS=0

# Check project structure
echo "Checking project structure..."
REQUIRED_DIRS=("agents" "api" "collectors" "common" "config" "dashboard" "models" "scripts" "topology")
for dir in "${REQUIRED_DIRS[@]}"; do
    if [ -d "$dir" ]; then
        echo "  ✓ $dir/"
    else
        echo "  ✗ $dir/ - MISSING"
        ERRORS=$((ERRORS + 1))
    fi
done
echo ""

# Check key files
echo "Checking key files..."
REQUIRED_FILES=(
    "docker-compose.yml"
    "requirements.txt"
    "README.md"
    "config/config.yaml"
    "topology/generator.py"
    "collectors/metric_collector.py"
    "agents/network_agents.py"
    "agents/tools.py"
    "api/server.py"
    "models/anomaly_detector.py"
    "common/config.py"
    "common/db_clients.py"
    "dashboard/package.json"
    "dashboard/src/App.js"
)

for file in "${REQUIRED_FILES[@]}"; do
    if [ -f "$file" ]; then
        echo "  ✓ $file"
    else
        echo "  ✗ $file - MISSING"
        ERRORS=$((ERRORS + 1))
    fi
done
echo ""

# Check Python
echo "Checking Python..."
if command -v python3 &> /dev/null; then
    PYTHON_VERSION=$(python3 --version)
    echo "  ✓ $PYTHON_VERSION"
else
    echo "  ✗ Python 3 not found"
    ERRORS=$((ERRORS + 1))
fi
echo ""

# Check Node.js
echo "Checking Node.js..."
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    echo "  ✓ Node.js $NODE_VERSION"
else
    echo "  ✗ Node.js not found"
    ERRORS=$((ERRORS + 1))
fi

if command -v npm &> /dev/null; then
    NPM_VERSION=$(npm --version)
    echo "  ✓ npm $NPM_VERSION"
else
    echo "  ✗ npm not found"
    ERRORS=$((ERRORS + 1))
fi
echo ""

# Check Docker
echo "Checking Docker..."
if command -v docker &> /dev/null; then
    DOCKER_VERSION=$(docker --version)
    echo "  ✓ $DOCKER_VERSION"
    
    if docker info &> /dev/null; then
        echo "  ✓ Docker daemon running"
    else
        echo "  ✗ Docker daemon not running"
        ERRORS=$((ERRORS + 1))
    fi
else
    echo "  ✗ Docker not found"
    ERRORS=$((ERRORS + 1))
fi
echo ""

# Check topology file
echo "Checking generated files..."
if [ -f "topology/topology.json" ]; then
    echo "  ✓ topology/topology.json exists"
else
    echo "  ⚠ topology/topology.json not generated yet"
    echo "    Run: python3 topology/generator.py"
fi
echo ""

# Check dashboard dependencies
echo "Checking dashboard..."
if [ -d "dashboard/node_modules" ]; then
    echo "  ✓ Dashboard dependencies installed"
else
    echo "  ⚠ Dashboard dependencies not installed"
    echo "    Run: cd dashboard && npm install"
fi
echo ""

# Summary
echo "=========================================="
if [ $ERRORS -eq 0 ]; then
    echo "  ✓ Verification PASSED"
    echo "=========================================="
    echo ""
    echo "Next steps:"
    echo "  1. ./scripts/start-demo.sh"
    echo "  2. python3 collectors/metric_collector.py"
    echo "  3. python3 api/server.py"
    echo "  4. cd dashboard && npm start"
else
    echo "  ✗ Verification FAILED ($ERRORS errors)"
    echo "=========================================="
    echo ""
    echo "Please fix the errors above before proceeding."
fi
echo ""
