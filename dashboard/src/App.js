import React, { useState, useEffect } from 'react';
import './App.css';
import NetworkTopology from './components/NetworkTopology';
import MetricsPanel from './components/MetricsPanel';
import AlarmPanel from './components/AlarmPanel';
import StatsPanel from './components/StatsPanel';
import AgentActivityPanel from './components/AgentActivityPanel';
import AgentChatPanel from './components/AgentChatPanel';
import axios from 'axios';

const API_BASE = 'http://localhost:8000/api/v1';

function App() {
  const [topology, setTopology] = useState({ nodes: [], links: [] });
  const [metrics, setMetrics] = useState([]);
  const [alarms, setAlarms] = useState([]);
  const [stats, setStats] = useState({});
  const [selectedNode, setSelectedNode] = useState(null);
  const [ws, setWs] = useState(null);
  const [agentActivity, setAgentActivity] = useState(null);

  // Debug: Log alarms state changes
  useEffect(() => {
    console.log('Alarms state updated:', alarms.length, alarms);
  }, [alarms]);

  // Fetch initial data
  useEffect(() => {
    fetchTopology();
    fetchMetrics();
    fetchStats();
    fetchAlarms();
    
    // Setup WebSocket
    const websocket = new WebSocket('ws://localhost:8000/ws');
    
    websocket.onopen = () => {
      console.log('WebSocket connected');
    };
    
    websocket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'alarm_analysis') {
        setAlarms(prev => [data.data, ...prev].slice(0, 50));
        // Track agent activity
        setAgentActivity({
          agent: data.data.agent || 'Unknown',
          action: 'Analyzed alarm',
          target: data.data.node_id,
          timestamp: new Date().toISOString()
        });
      } else if (data.type === 'action_executed') {
        console.log('Action executed:', data.data);
        setAgentActivity({
          agent: 'System',
          action: 'Executed action',
          target: data.data.node_id,
          timestamp: new Date().toISOString()
        });
      }
    };
    
    websocket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
    
    setWs(websocket);
    
    // Polling for metrics and alarms
    const metricsInterval = setInterval(fetchMetrics, 60000);
    const statsInterval = setInterval(fetchStats, 60000);
    const alarmsInterval = setInterval(fetchAlarms, 60000);
    
    return () => {
      if (websocket) websocket.close();
      clearInterval(metricsInterval);
      clearInterval(statsInterval);
      clearInterval(alarmsInterval);
    };
  }, []);

  const fetchTopology = async () => {
    try {
      const response = await axios.get(`${API_BASE}/topology`);
      if (response.data.topology) {
        const nodes = response.data.topology.map(item => item.node);
        const links = response.data.topology.flatMap(item => 
          item.links.map(link => ({
            source: item.node.id,
            target: link.target,
            bandwidth: link.bandwidth
          }))
        );
        setTopology({ nodes, links });
      }
    } catch (error) {
      console.error('Error fetching topology:', error);
    }
  };

  const fetchMetrics = async () => {
    try {
      const response = await axios.get(`${API_BASE}/metrics`);
      if (response.data.nodes) {
        setMetrics(response.data.nodes);
      }
    } catch (error) {
      console.error('Error fetching metrics:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API_BASE}/stats`);
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchAlarms = async () => {
    try {
      const response = await axios.get(`${API_BASE}/alarms`);
      console.log('Fetched alarms:', response.data); // Debug log
      if (response.data.alarms) {
        setAlarms(response.data.alarms);
      }
    } catch (error) {
      console.error('Error fetching alarms:', error);
    }
  };

  const handleRefreshAlarms = () => {
    console.log('Manual alarm refresh triggered'); // Debug log
    fetchAlarms();
  };

  const handleNodeClick = (node) => {
    setSelectedNode(node);
  };

  const handleAnalyzeAlarm = async (alarm) => {
    try {
      // Immediately show agent activity
      setAgentActivity({
        agent: 'Master Agent',
        action: 'Analyzing alarm',
        target: alarm.node_id,
        timestamp: new Date().toISOString()
      });

      // Convert grouped alarm format to API format
      const apiAlarm = {
        node_id: alarm.node_id,
        type: alarm.alarms ? alarm.alarms[0].type : alarm.type,
        severity: alarm.severity,
        cpu: null,
        memory: null,
        bandwidth: null
      };
      
      // Get current metrics for the node
      const nodeMetrics = metrics.find(m => m.node_id === alarm.node_id);
      if (nodeMetrics) {
        apiAlarm.cpu = nodeMetrics.cpu;
        apiAlarm.memory = nodeMetrics.memory;
        apiAlarm.bandwidth = nodeMetrics.bandwidth;
      }
      
      const response = await axios.post(`${API_BASE}/alarms/analyze`, apiAlarm);
      setAlarms(prev => [response.data, ...prev].slice(0, 50));
      
      // Update agent activity with result
      setAgentActivity({
        agent: response.data.agent || 'RuleBasedAnalysis',
        action: 'Completed analysis',
        target: alarm.node_id,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error analyzing alarm:', error);
      alert(`Failed to analyze alarm: ${error.response?.data?.detail || error.message}`);
      
      // Show error in agent activity
      setAgentActivity({
        agent: 'System',
        action: 'Analysis failed',
        target: alarm.node_id,
        timestamp: new Date().toISOString()
      });
    }
  };

  const handleExecuteAction = async (nodeId, action, reason) => {
    try {
      // Show immediate agent activity
      setAgentActivity({
        agent: 'System Agent',
        action: `Executing ${action}`,
        target: nodeId,
        timestamp: new Date().toISOString()
      });

      await axios.post(`${API_BASE}/actions/execute`, {
        node_id: nodeId,
        action,
        reason
      });
      
      // Simulate node restart
      if (action === 'restart') {
        // Hide node for 30 seconds
        setTopology(prev => ({
          ...prev,
          nodes: prev.nodes.map(n => 
            n.id === nodeId ? { ...n, restarting: true } : n
          )
        }));
        
        // After 30 seconds, show node in green (healthy) status
        setTimeout(() => {
          setTopology(prev => ({
            ...prev,
            nodes: prev.nodes.map(n => 
              n.id === nodeId ? { ...n, restarting: false, status: 'normal' } : n
            )
          }));
          
          // Update metrics to show healthy values
          setMetrics(prev => prev.map(m => 
            m.node_id === nodeId ? { 
              ...m, 
              cpu: 20 + Math.random() * 30,
              memory: 30 + Math.random() * 20,
              bandwidth: 400 + Math.random() * 200
            } : m
          ));
        }, 30000);
        
        alert(`✓ Node ${nodeId} restarting... (will recover in 30s)`);
      } else {
        alert(`✓ Action "${action}" executed on node ${nodeId}`);
      }
    } catch (error) {
      console.error('Error executing action:', error);
      alert(`✗ Failed to execute action: ${error.message}`);
    }
  };

  const handleAgentChatMessage = (message) => {
    // Show specific agent activity based on message type
    const lowerMessage = message.toLowerCase();
    let agent = 'Chat Interface';
    let action = 'Processing query';
    
    if (lowerMessage.includes('status') || lowerMessage.includes('health')) {
      agent = 'Master Agent';
      action = 'Network status check';
    } else if (lowerMessage.includes('alarm') || lowerMessage.includes('alert')) {
      agent = 'Fixed Network';
      action = 'Alarm analysis';
    } else if (lowerMessage.includes('performance') || lowerMessage.includes('metric')) {
      agent = 'Master Agent';
      action = 'Performance analysis';
    }
    
    setAgentActivity({
      agent: agent,
      action: action,
      target: 'Network',
      timestamp: new Date().toISOString()
    });
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>🌐 Autonomous Network Management</h1>
        <div className="header-stats">
          <div className="stat-item">
            <span className="stat-label">Total Nodes:</span>
            <span className="stat-value">{stats.total_nodes || 0}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Active:</span>
            <span className="stat-value normal">{stats.status_distribution?.normal || 0}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Warning:</span>
            <span className="stat-value warning">{stats.status_distribution?.warning || 0}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Critical:</span>
            <span className="stat-value critical">{stats.status_distribution?.critical || 0}</span>
          </div>
        </div>
      </header>

      <div className="main-container">
        <div className="left-panel">
          <StatsPanel stats={stats} />
          <AlarmPanel 
            alarms={alarms} 
            onAnalyze={handleAnalyzeAlarm}
            onExecuteAction={handleExecuteAction}
            onRefresh={handleRefreshAlarms}
          />
        </div>

        <div className="center-panel">
          <NetworkTopology 
            topology={topology}
            metrics={metrics}
            onNodeClick={handleNodeClick}
            selectedNode={selectedNode}
          />
        </div>

        <div className="right-panel">
          <MetricsPanel 
            selectedNode={selectedNode}
            metrics={metrics}
            onExecuteAction={handleExecuteAction}
          />
        </div>
      </div>

      <div className="bottom-container">
        <div className="bottom-left">
          <AgentActivityPanel agentActivity={agentActivity} />
        </div>
        <div className="bottom-right">
          <AgentChatPanel onSendMessage={handleAgentChatMessage} />
        </div>
      </div>
    </div>
  );
}

export default App;
