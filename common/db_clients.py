"""Database client managers for InfluxDB, Neo4j, Redis, and Kafka"""

from influxdb_client import InfluxDBClient, Point, WritePrecision
from influxdb_client.client.write_api import SYNCHRONOUS
from neo4j import GraphDatabase
import redis
from kafka import KafkaProducer, KafkaConsumer
import json
import logging
from typing import Dict, List, Any, Optional
from .config import config

logger = logging.getLogger(__name__)

class InfluxDBManager:
    """InfluxDB client for time-series metrics storage"""
    
    def __init__(self):
        self.client = InfluxDBClient(
            url=config.get("influxdb.url"),
            token=config.get("influxdb.token"),
            org=config.get("influxdb.org")
        )
        self.write_api = self.client.write_api(write_options=SYNCHRONOUS)
        self.query_api = self.client.query_api()
        self.bucket = config.get("influxdb.bucket")
        logger.info(f"InfluxDB connected: {config.get('influxdb.url')}")
    
    def write_metric(self, measurement: str, tags: Dict, fields: Dict):
        """Write a metric point to InfluxDB"""
        try:
            point = Point(measurement)
            for k, v in tags.items():
                point.tag(k, str(v))
            for k, v in fields.items():
                point.field(k, float(v))
            
            self.write_api.write(bucket=self.bucket, record=point)
        except Exception as e:
            logger.error(f"Error writing metric: {e}")
    
    def query_metrics(self, node_id: str, timerange: str = "5m") -> List[Dict]:
        """Query metrics for a specific node"""
        try:
            query = f'''
            from(bucket: "{self.bucket}")
              |> range(start: -{timerange})
              |> filter(fn: (r) => r["node_id"] == "{node_id}")
              |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
            '''
            result = self.query_api.query(query)
            
            metrics = []
            for table in result:
                for record in table.records:
                    metrics.append({
                        "time": record.get_time().isoformat(),
                        "node_id": record.values.get("node_id"),
                        "cpu": record.values.get("cpu", 0),
                        "memory": record.values.get("memory", 0),
                        "bandwidth": record.values.get("bandwidth", 0)
                    })
            return metrics
        except Exception as e:
            logger.error(f"Error querying metrics: {e}")
            return []
    
    def close(self):
        """Close InfluxDB connection"""
        self.client.close()

class Neo4jManager:
    """Neo4j client for network topology graph storage"""
    
    def __init__(self):
        self.driver = GraphDatabase.driver(
            config.get("neo4j.uri"),
            auth=(config.get("neo4j.user"), config.get("neo4j.password"))
        )
        logger.info(f"Neo4j connected: {config.get('neo4j.uri')}")
        self._create_constraints()
    
    def _create_constraints(self):
        """Create database constraints and indexes"""
        with self.driver.session() as session:
            try:
                session.run("CREATE CONSTRAINT node_id IF NOT EXISTS FOR (n:NetworkNode) REQUIRE n.id IS UNIQUE")
                session.run("CREATE INDEX node_type IF NOT EXISTS FOR (n:NetworkNode) ON (n.type)")
                session.run("CREATE INDEX node_region IF NOT EXISTS FOR (n:NetworkNode) ON (n.region)")
            except Exception as e:
                logger.warning(f"Constraint creation warning: {e}")
    
    def create_node(self, node_data: Dict):
        """Create or update a network node"""
        with self.driver.session() as session:
            session.run(
                """
                MERGE (n:NetworkNode {id: $id})
                SET n += $props
                """,
                id=node_data["id"],
                props=node_data
            )
    
    def create_link(self, source: str, target: str, props: Dict):
        """Create a link between two nodes"""
        with self.driver.session() as session:
            session.run(
                """
                MATCH (a:NetworkNode {id: $source})
                MATCH (b:NetworkNode {id: $target})
                MERGE (a)-[r:CONNECTED_TO]->(b)
                SET r += $props
                """,
                source=source,
                target=target,
                props=props
            )
    
    def get_topology(self) -> List[Dict]:
        """Get complete network topology"""
        with self.driver.session() as session:
            # Get all nodes first
            nodes_result = session.run("MATCH (n:NetworkNode) RETURN n")
            nodes = [dict(record["n"]) for record in nodes_result]
            
            # Get all links
            links_result = session.run(
                """
                MATCH (n:NetworkNode)-[r:CONNECTED_TO]->(m:NetworkNode)
                RETURN n.id as source, m.id as target, r.bandwidth as bandwidth, r.latency as latency
                """
            )
            
            # Build links map
            links_map = {}
            for record in links_result:
                source = record["source"]
                if source not in links_map:
                    links_map[source] = []
                links_map[source].append({
                    "target": record["target"],
                    "bandwidth": record["bandwidth"],
                    "latency": record["latency"]
                })
            
            # Combine nodes with their links
            return [
                {
                    "node": node,
                    "links": links_map.get(node["id"], [])
                }
                for node in nodes
            ]
    
    def get_neighbors(self, node_id: str) -> List[Dict]:
        """Get neighboring nodes"""
        with self.driver.session() as session:
            result = session.run(
                """
                MATCH (n:NetworkNode {id: $id})-[r]-(m:NetworkNode)
                RETURN m, type(r) as rel_type
                """,
                id=node_id
            )
            return [{"node": dict(record["m"]), "relationship": record["rel_type"]} for record in result]
    
    def clear_all(self):
        """Clear all data (for testing)"""
        with self.driver.session() as session:
            session.run("MATCH (n) DETACH DELETE n")
    
    def close(self):
        """Close Neo4j connection"""
        self.driver.close()

class RedisManager:
    """Redis client for caching and temporary data storage"""
    
    def __init__(self):
        self.client = redis.Redis(
            host=config.get("redis.host"),
            port=config.get("redis.port"),
            db=config.get("redis.db"),
            decode_responses=True
        )
        logger.info(f"Redis connected: {config.get('redis.host')}:{config.get('redis.port')}")
    
    def set(self, key: str, value: Any, ex: Optional[int] = None):
        """Set a key-value pair with optional expiration"""
        try:
            self.client.set(key, json.dumps(value), ex=ex)
        except Exception as e:
            logger.error(f"Error setting Redis key: {e}")
    
    def get(self, key: str) -> Optional[Any]:
        """Get value by key"""
        try:
            value = self.client.get(key)
            return json.loads(value) if value else None
        except Exception as e:
            logger.error(f"Error getting Redis key: {e}")
            return None
    
    def delete(self, key: str):
        """Delete a key"""
        self.client.delete(key)
    
    def exists(self, key: str) -> bool:
        """Check if key exists"""
        return self.client.exists(key) > 0
    
    def keys(self, pattern: str = "*") -> List[str]:
        """Get keys matching pattern"""
        return self.client.keys(pattern)

class KafkaManager:
    """Kafka client for event streaming"""
    
    def __init__(self):
        self.bootstrap_servers = config.get("kafka.bootstrap_servers")
        self.producer = KafkaProducer(
            bootstrap_servers=self.bootstrap_servers,
            value_serializer=lambda v: json.dumps(v).encode('utf-8')
        )
        logger.info(f"Kafka producer connected: {self.bootstrap_servers}")
    
    def send_event(self, topic: str, event: Dict):
        """Send an event to a Kafka topic"""
        try:
            future = self.producer.send(topic, event)
            future.get(timeout=10)
        except Exception as e:
            logger.error(f"Error sending Kafka event: {e}")
    
    def create_consumer(self, topic: str, group_id: str) -> KafkaConsumer:
        """Create a Kafka consumer for a topic"""
        return KafkaConsumer(
            topic,
            bootstrap_servers=self.bootstrap_servers,
            group_id=group_id,
            value_deserializer=lambda m: json.loads(m.decode('utf-8')),
            auto_offset_reset='latest'
        )
    
    def close(self):
        """Close Kafka producer"""
        self.producer.close()

# Singleton instances
_influx_instance = None
_neo4j_instance = None
_redis_instance = None
_kafka_instance = None

def get_influx() -> InfluxDBManager:
    global _influx_instance
    if _influx_instance is None:
        _influx_instance = InfluxDBManager()
    return _influx_instance

def get_neo4j() -> Neo4jManager:
    global _neo4j_instance
    if _neo4j_instance is None:
        _neo4j_instance = Neo4jManager()
    return _neo4j_instance

def get_redis() -> RedisManager:
    global _redis_instance
    if _redis_instance is None:
        _redis_instance = RedisManager()
    return _redis_instance

def get_kafka() -> KafkaManager:
    global _kafka_instance
    if _kafka_instance is None:
        _kafka_instance = KafkaManager()
    return _kafka_instance
