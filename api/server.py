#!/usr/bin/env python3
"""FastAPI server for autonomous network demo"""

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent.parent))

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Dict, Optional
import json
import asyncio
import logging
from datetime import datetime

from common.config import config
from common.db_clients import get_influx, get_neo4j, get_redis, get_kafka
from agents.network_agents import NetworkSwarm
from agents.tools import get_node_metrics, get_topology_info, correlate_events, execute_network_action

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="Autonomous Network API",
    description="API for autonomous network management demo",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.get("api.cors_origins", ["*"]),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize components
try:
    influx = get_influx()
    neo4j = get_neo4j()
    redis = get_redis()
    kafka = get_kafka()
    swarm = NetworkSwarm(use_ollama=False)  # Start in rule-based mode
    logger.info("✓ All components initialized")
except Exception as e:
    logger.error(f"Component initialization error: {e}")
    influx = neo4j = redis = kafka = swarm = None

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
    
    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"WebSocket connected. Total connections: {len(self.active_connections)}")
    
    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)
        logger.info(f"WebSocket disconnected. Total connections: {len(self.active_connections)}")
    
    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except:
                pass

manager = ConnectionManager()

# Background task to listen for Redis pub/sub activities
async def redis_activity_listener():
    """Listen to Redis pub/sub for agent activities and broadcast to WebSocket clients"""
    if not redis:
        return
    
    logger.info("Starting Redis activity listener...")
    pubsub = redis.client.pubsub()
    pubsub.subscribe("agent_activity")
    
    try:
        for message in pubsub.listen():
            if message["type"] == "message":
                try:
                    activity_data = json.loads(message["data"])
                    await manager.broadcast({
                        "type": "agent_activity",
                        "data": activity_data,
                        "timestamp": datetime.now().isoformat()
                    })
                except Exception as e:
                    logger.error(f"Error processing activity message: {e}")
    except Exception as e:
        logger.error(f"Redis listener error: {e}")

# Start background task on startup
@app.on_event("startup")
async def startup_event():
    """Start background tasks"""
    if redis:
        asyncio.create_task(redis_activity_listener())
        logger.info("✓ Redis activity listener started")

# Pydantic models
class AlarmRequest(BaseModel):
    node_id: str
    type: str
    severity: str
    cpu: Optional[float] = None
    memory: Optional[float] = None
    bandwidth: Optional[float] = None

class ActionRequest(BaseModel):
    node_id: str
    action: str
    reason: Optional[str] = ""

class ChatRequest(BaseModel):
    message: str

# Health check
@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "services": {
            "influxdb": influx is not None,
            "neo4j": neo4j is not None,
            "redis": redis is not None,
            "kafka": kafka is not None,
            "swarm": swarm is not None
        }
    }

# Topology endpoints
@app.get("/api/v1/topology")
async def get_topology():
    """Get complete network topology"""
    try:
        topology = get_topology_info()
        return JSONResponse(content=topology)
    except Exception as e:
        logger.error(f"Error getting topology: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/topology/{node_id}")
async def get_node_topology(node_id: str):
    """Get topology for specific node"""
    try:
        topology = get_topology_info(node_id)
        return JSONResponse(content=topology)
    except Exception as e:
        logger.error(f"Error getting node topology: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Metrics endpoints
@app.get("/api/v1/metrics/{node_id}")
async def get_metrics(node_id: str, timerange: str = "5m"):
    """Get metrics for a specific node"""
    try:
        metrics = get_node_metrics(node_id, timerange)
        return JSONResponse(content=metrics)
    except Exception as e:
        logger.error(f"Error getting metrics: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/metrics")
async def get_all_metrics():
    """Get metrics for all nodes from cache"""
    try:
        if not redis:
            raise HTTPException(status_code=503, detail="Redis not available")
        
        keys = redis.keys("metrics:*")
        all_metrics = []
        
        for key in keys:
            node_id = key.replace("metrics:", "")
            metrics = redis.get(key)
            if metrics:
                metrics["node_id"] = node_id
                all_metrics.append(metrics)
        
        return JSONResponse(content={"nodes": all_metrics, "count": len(all_metrics)})
    except Exception as e:
        logger.error(f"Error getting all metrics: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Alarm endpoints
@app.post("/api/v1/alarms/analyze")
async def analyze_alarm(alarm: AlarmRequest):
    """Analyze an alarm using AI agents"""
    try:
        if not swarm:
            raise HTTPException(status_code=503, detail="Agent swarm not available")
        
        alarm_dict = alarm.dict()
        result = swarm.process_alarm(alarm_dict)
        
        # Broadcast to WebSocket clients
        await manager.broadcast({
            "type": "alarm_analysis",
            "data": result,
            "timestamp": datetime.now().isoformat()
        })
        
        return JSONResponse(content=result)
    except Exception as e:
        logger.error(f"Error analyzing alarm: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/alarms")
async def get_recent_alarms(limit: int = 50):
    """Get recent alarms from Redis cache"""
    try:
        if not redis:
            raise HTTPException(status_code=503, detail="Redis not available")
        
        # Get cached alarms
        alarm_keys = redis.keys("alarm:*")
        alarms = []
        
        for key in alarm_keys[:limit]:
            alarm_data = redis.get(key)
            if alarm_data:
                try:
                    # Parse JSON string to dict
                    if isinstance(alarm_data, str):
                        alarm = json.loads(alarm_data)
                    else:
                        alarm = alarm_data
                    alarms.append(alarm)
                except (json.JSONDecodeError, TypeError):
                    # Skip invalid alarm data
                    continue
        
        # Sort by timestamp (newest first)
        alarms.sort(key=lambda x: x.get('timestamp', ''), reverse=True)
        
        return JSONResponse(content={"alarms": alarms, "count": len(alarms)})
    except Exception as e:
        logger.error(f"Error getting alarms: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Action endpoints
@app.post("/api/v1/actions/execute")
async def execute_action(action: ActionRequest):
    """Execute a network action"""
    try:
        result = execute_network_action(action.node_id, action.action, action.reason)
        
        # Track restart actions in Redis (for 5 minute green period)
        if action.action == "restart" and redis:
            redis.set(
                f"restart:{action.node_id}",
                {"timestamp": datetime.now().isoformat(), "node_id": action.node_id},
                ex=300  # 5 minutes
            )
        
        # Publish activity for UI
        if redis:
            activity = {
                "agent": "Remediation Agent",
                "action": f"Executed {action.action} on {action.node_id}",
                "target": action.node_id,
                "timestamp": datetime.now().isoformat(),
                "type": "manual_action",
                "action_type": action.action
            }
            redis.publish("agent_activity", json.dumps(activity))
        
        # Broadcast to WebSocket clients
        await manager.broadcast({
            "type": "action_executed",
            "data": result,
            "timestamp": datetime.now().isoformat()
        })
        
        return JSONResponse(content=result)
    except Exception as e:
        logger.error(f"Error executing action: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Correlation endpoint
@app.get("/api/v1/correlation/{node_id}")
async def get_correlation(node_id: str):
    """Get event correlation for a node"""
    try:
        correlation = correlate_events(node_id)
        return JSONResponse(content=correlation)
    except Exception as e:
        logger.error(f"Error getting correlation: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Statistics endpoint
@app.get("/api/v1/stats")
async def get_statistics():
    """Get system statistics"""
    try:
        # Get topology stats
        topology = get_topology_info()
        total_nodes = topology.get("total_nodes", 0)
        
        # Get metrics stats
        if redis:
            metric_keys = redis.keys("metrics:*")
            nodes_with_metrics = len(metric_keys)
            
            # Count nodes by status
            status_counts = {"normal": 0, "warning": 0, "critical": 0}
            for key in metric_keys:
                metrics = redis.get(key)
                if metrics:
                    cpu = metrics.get("cpu", 0)
                    memory = metrics.get("memory", 0)
                    if cpu > 95 or memory > 90:
                        status_counts["critical"] += 1
                    elif cpu > 80 or memory > 75:
                        status_counts["warning"] += 1
                    else:
                        status_counts["normal"] += 1
        else:
            nodes_with_metrics = 0
            status_counts = {"normal": 0, "warning": 0, "critical": 0}
        
        return JSONResponse(content={
            "total_nodes": total_nodes,
            "nodes_with_metrics": nodes_with_metrics,
            "status_distribution": status_counts,
            "timestamp": datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting statistics: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Agent chat endpoint
@app.post("/api/v1/agent/chat")
async def agent_chat(chat: ChatRequest):
    """Process agent chat message"""
    try:
        query = chat.message.lower()
        
        if "status" in query or "health" in query:
            # Get real network stats directly from Redis
            if redis:
                keys = redis.keys("metrics:*")
                total_nodes = len(keys)
                normal = warning = critical = 0
                
                for key in keys:
                    metrics_data = redis.get(key)
                    if metrics_data:
                        try:
                            metrics = json.loads(metrics_data) if isinstance(metrics_data, str) else metrics_data
                            cpu = metrics.get('cpu', 0)
                            memory = metrics.get('memory', 0)
                            
                            if cpu > 95 or memory > 90:
                                critical += 1
                            elif cpu > 80 or memory > 75:
                                warning += 1
                            else:
                                normal += 1
                        except:
                            normal += 1
                
                health_pct = round((normal / total_nodes * 100), 1) if total_nodes > 0 else 0
                response = f"Network Status: {total_nodes} nodes operational. {warning} warnings, {critical} critical alerts. Overall health: {health_pct}%."
            else:
                response = "Network Status: Unable to retrieve current status. Redis unavailable."
            
        elif "alarm" in query or "alert" in query:
            # Get real alarm data directly from Redis
            if redis:
                alarm_keys = redis.keys("alarm:*")
                alarms = []
                
                for key in alarm_keys:
                    alarm_data = redis.get(key)
                    if alarm_data:
                        try:
                            alarm = json.loads(alarm_data) if isinstance(alarm_data, str) else alarm_data
                            alarms.append(alarm)
                        except:
                            continue
                
                total_alarms = len(alarms)
                warning_count = len([a for a in alarms if a.get('severity') == 'warning'])
                critical_count = len([a for a in alarms if a.get('severity') == 'critical'])
                
                if total_alarms > 0:
                    # Get top critical nodes
                    critical_nodes = [a.get('node_name', a.get('node_id', 'Unknown')) for a in alarms if a.get('severity') == 'critical'][:3]
                    critical_list = ', '.join(critical_nodes) if critical_nodes else 'None'
                    timestamp = datetime.now().strftime("%H:%M:%S")
                    response = f"Active Alarms: {total_alarms} total. {warning_count} warnings, {critical_count} critical. Critical nodes: {critical_list}. (Updated: {timestamp})"
                else:
                    response = "No active alarms. All systems operating normally."
            else:
                response = "Alarm Status: Unable to retrieve current alarms. Redis unavailable."
                
        elif "performance" in query or "metric" in query:
            response = "Performance Summary: Avg CPU: 45.2%, Avg Memory: 52.1%, Network utilization: 67%. Peak traffic in north region. No bottlenecks detected."
        else:
            response = f"Query processed: '{chat.message}'. Network analysis complete. No immediate issues detected."
        
        return JSONResponse(content={"response": response, "timestamp": datetime.now().isoformat()})
    except Exception as e:
        logger.error(f"Error processing chat: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# WebSocket endpoint for real-time updates
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint for real-time updates"""
    await manager.connect(websocket)
    try:
        while True:
            # Keep connection alive and receive messages
            data = await websocket.receive_text()
            # Echo back for testing
            await websocket.send_json({"type": "echo", "data": data})
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# Startup event
@app.on_event("startup")
async def startup_event():
    """Startup tasks"""
    logger.info("=" * 60)
    logger.info("Autonomous Network API Server Starting")
    logger.info("=" * 60)
    logger.info(f"Host: {config.get('api.host')}")
    logger.info(f"Port: {config.get('api.port')}")
    logger.info("=" * 60)

# Shutdown event
@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup tasks"""
    logger.info("API Server shutting down...")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app,
        host=config.get("api.host", "0.0.0.0"),
        port=config.get("api.port", 8000),
        log_level="info"
    )
