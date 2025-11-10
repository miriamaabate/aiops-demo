#!/bin/bash

# Start Autonomous Agent
echo "🤖 Starting Autonomous Agent..."
echo "================================"
echo ""
echo "The autonomous agent will:"
echo "  - Monitor network every 30 seconds"
echo "  - Detect critical nodes (CPU > 95% or Memory > 90%)"
echo "  - Automatically analyze and remediate issues"
echo "  - Log all actions to Recent Activity"
echo ""
echo "Press Ctrl+C to stop"
echo ""

cd "$(dirname "$0")/.."
python agents/autonomous_agent.py
