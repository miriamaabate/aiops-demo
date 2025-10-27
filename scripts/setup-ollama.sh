#!/bin/bash

echo "=== Ollama Setup Script ==="

# Check if Ollama is installed
if ! command -v ollama &> /dev/null; then
    echo "Installing Ollama..."
    curl -fsSL https://ollama.com/install.sh | sh
else
    echo "Ollama already installed"
fi

# Start Ollama service in background
echo "Starting Ollama service..."
ollama serve > /dev/null 2>&1 &
OLLAMA_PID=$!
echo "Ollama PID: $OLLAMA_PID"

# Wait for service to start
sleep 5

# Pull llama3:8b model
echo "Pulling llama3:8b model (this may take a few minutes)..."
ollama pull llama3:8b

# Verify installation
echo "Verifying installation..."
ollama list

echo ""
echo "=== Ollama Setup Complete ==="
echo "Service running at: http://localhost:11434"
echo "Model: llama3:8b"
echo ""
echo "Test with: ollama run llama3:8b 'Hello'"
