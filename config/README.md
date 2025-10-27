# Configuration Guide

## Overview

The system uses YAML-based configuration with environment variable override support.

## Configuration Files

- `config.yaml` - Main configuration file
- `ollama-config.yaml` - Ollama-specific settings
- `prometheus.yml` - Prometheus monitoring configuration

## Environment Variables

Copy `.env.example` to `.env` and customize as needed:

```bash
cp .env.example .env
```

### Available Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| OLLAMA_HOST | Ollama service URL | http://localhost:11434 |
| OLLAMA_MODEL | LLM model to use | llama3:8b |
| INFLUXDB_URL | InfluxDB URL | http://localhost:8086 |
| INFLUXDB_TOKEN | InfluxDB auth token | demo-token |
| NEO4J_URI | Neo4j connection URI | bolt://localhost:7687 |
| NEO4J_PASSWORD | Neo4j password | demo-password |
| REDIS_HOST | Redis host | localhost |
| KAFKA_BOOTSTRAP_SERVERS | Kafka servers | localhost:9092 |

## Configuration Structure

```yaml
ollama:
  host: "http://localhost:11434"
  model: "llama3:8b"

influxdb:
  url: "http://localhost:8086"
  token: "demo-token"
  org: "network-demo"
  bucket: "network_metrics"

neo4j:
  uri: "bolt://localhost:7687"
  user: "neo4j"
  password: "demo-password"

# ... more configuration
```

## Usage in Code

```python
from common.config import config

# Get configuration value
ollama_host = config.get("ollama.host")

# Get with default
port = config.get("api.port", 8000)

# Validate configuration
config.validate()
```

## Validation

Required configuration keys are validated on startup. Missing required keys will raise an error.
