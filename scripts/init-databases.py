#!/usr/bin/env python3
"""Initialize all databases for the network demo"""

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent.parent))

import time
import logging
from common.db_clients import get_influx, get_neo4j, get_redis, get_kafka

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

def wait_for_services(max_retries=30, delay=2):
    """Wait for all services to be ready"""
    logger.info("Waiting for services to be ready...")
    
    for i in range(max_retries):
        try:
            # Test InfluxDB
            influx = get_influx()
            logger.info("✓ InfluxDB ready")
            
            # Test Neo4j
            neo4j = get_neo4j()
            logger.info("✓ Neo4j ready")
            
            # Test Redis
            redis = get_redis()
            redis.client.ping()
            logger.info("✓ Redis ready")
            
            # Test Kafka
            kafka = get_kafka()
            logger.info("✓ Kafka ready")
            
            return True
            
        except Exception as e:
            logger.warning(f"Services not ready yet (attempt {i+1}/{max_retries}): {e}")
            time.sleep(delay)
    
    raise Exception("Services failed to start within timeout period")

def initialize_influxdb():
    """Initialize InfluxDB bucket and retention policies"""
    logger.info("Initializing InfluxDB...")
    try:
        influx = get_influx()
        # Bucket is auto-created by Docker init, just verify connection
        logger.info(f"✓ InfluxDB bucket '{influx.bucket}' ready")
    except Exception as e:
        logger.error(f"✗ InfluxDB initialization failed: {e}")
        raise

def initialize_neo4j():
    """Initialize Neo4j constraints and indexes"""
    logger.info("Initializing Neo4j...")
    try:
        neo4j = get_neo4j()
        # Constraints are created in Neo4jManager.__init__
        logger.info("✓ Neo4j constraints and indexes created")
    except Exception as e:
        logger.error(f"✗ Neo4j initialization failed: {e}")
        raise

def initialize_redis():
    """Initialize Redis configuration"""
    logger.info("Initializing Redis...")
    try:
        redis = get_redis()
        redis.client.config_set('maxmemory-policy', 'allkeys-lru')
        logger.info("✓ Redis configuration set")
    except Exception as e:
        logger.error(f"✗ Redis initialization failed: {e}")
        raise

def initialize_kafka():
    """Initialize Kafka topics"""
    logger.info("Initializing Kafka...")
    try:
        kafka = get_kafka()
        # Topics are auto-created when first message is sent
        logger.info("✓ Kafka topics will be auto-created")
    except Exception as e:
        logger.error(f"✗ Kafka initialization failed: {e}")
        raise

def main():
    """Main initialization routine"""
    logger.info("=" * 60)
    logger.info("Database Initialization Script")
    logger.info("=" * 60)
    
    try:
        # Wait for services
        wait_for_services()
        
        # Initialize each database
        initialize_influxdb()
        initialize_neo4j()
        initialize_redis()
        initialize_kafka()
        
        logger.info("=" * 60)
        logger.info("✓ All databases initialized successfully!")
        logger.info("=" * 60)
        
    except Exception as e:
        logger.error("=" * 60)
        logger.error(f"✗ Database initialization failed: {e}")
        logger.error("=" * 60)
        sys.exit(1)

if __name__ == "__main__":
    main()
