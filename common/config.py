import os
import yaml
from pathlib import Path
from typing import Any, Optional

class Config:
    """Singleton configuration manager with environment variable override support"""
    
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialized = False
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return
        self._load_config()
        self._initialized = True
    
    def _load_config(self):
        """Load configuration from YAML file"""
        config_path = Path(__file__).parent.parent / "config" / "config.yaml"
        
        if not config_path.exists():
            raise FileNotFoundError(f"Configuration file not found: {config_path}")
        
        with open(config_path) as f:
            self._config = yaml.safe_load(f)
        
        self._apply_env_overrides()
    
    def _apply_env_overrides(self):
        """Apply environment variable overrides"""
        env_mappings = {
            "OLLAMA_HOST": "ollama.host",
            "OLLAMA_MODEL": "ollama.model",
            "INFLUXDB_URL": "influxdb.url",
            "INFLUXDB_TOKEN": "influxdb.token",
            "INFLUXDB_ORG": "influxdb.org",
            "INFLUXDB_BUCKET": "influxdb.bucket",
            "NEO4J_URI": "neo4j.uri",
            "NEO4J_USER": "neo4j.user",
            "NEO4J_PASSWORD": "neo4j.password",
            "REDIS_HOST": "redis.host",
            "REDIS_PORT": "redis.port",
            "KAFKA_BOOTSTRAP_SERVERS": "kafka.bootstrap_servers",
            "API_HOST": "api.host",
            "API_PORT": "api.port",
        }
        
        for env_var, config_key in env_mappings.items():
            value = os.getenv(env_var)
            if value:
                self._set_nested(config_key, value)
    
    def _set_nested(self, key: str, value: Any):
        """Set nested configuration value"""
        keys = key.split(".")
        config = self._config
        for k in keys[:-1]:
            config = config.setdefault(k, {})
        config[keys[-1]] = value
    
    def get(self, key: str, default: Any = None) -> Any:
        """Get configuration value by dot-notation key"""
        keys = key.split(".")
        value = self._config
        
        for k in keys:
            if isinstance(value, dict):
                value = value.get(k)
            else:
                return default
            
            if value is None:
                return default
        
        return value
    
    def get_all(self) -> dict:
        """Get entire configuration"""
        return self._config.copy()
    
    def validate(self) -> bool:
        """Validate required configuration parameters"""
        required_keys = [
            "ollama.host",
            "influxdb.url",
            "neo4j.uri",
            "redis.host",
            "kafka.bootstrap_servers"
        ]
        
        for key in required_keys:
            if self.get(key) is None:
                raise ValueError(f"Required configuration missing: {key}")
        
        return True

# Global configuration instance
config = Config()

if __name__ == "__main__":
    # Test configuration
    try:
        config.validate()
        print("✓ Configuration loaded successfully")
        print(f"  Ollama host: {config.get('ollama.host')}")
        print(f"  InfluxDB URL: {config.get('influxdb.url')}")
        print(f"  Neo4j URI: {config.get('neo4j.uri')}")
    except Exception as e:
        print(f"✗ Configuration error: {e}")
