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
  const previousMetricsRef = React.useRef([]);

  // Debug: Log alarms state changes
  useEffect(() => {
    console.log('Alarms state updated:', alarms.length, alarms);
  }, [alarms]);

  // Fetch initial data
  useEffect(() => {
    // Show initial activity
    setAgentActivity({
      agent: 'System Monitor',
      action: 'Network monitoring system initialized - Scanning 66 nodes',
      target: 'Network',
      timestamp: new Date().toISOString()
    });
    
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
      } else if (data.type === 'agent_activity') {
        // Receive agent activity from autonomous agent or manual actions
        console.log('Agent activity:', data.data);
        setAgentActivity(data.data);
      }
    };
    
    websocket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
    
    setWs(websocket);
    
    // Polling for metrics and alarms
    const metricsInterval = setInterval(fetchMetrics, 60000); // Every 60 seconds
    const statsInterval = setInterval(fetchStats, 60000); // Every 60 seconds
    const alarmsInterval = setInterval(fetchAlarms, 60000); // Every 60 seconds
    
    // Periodic monitoring activity updates
    const monitoringActivities = [
      'Monitoring network health across all layers',
      'Checking node performance metrics',
      'Analyzing traffic patterns',
      'Validating network connectivity',
      'Scanning for anomalies'
    ];
    
    let activityIndex = 0;
    const monitoringInterval = setInterval(() => {
      setAgentActivity({
        agent: 'System Monitor',
        action: monitoringActivities[activityIndex],
        target: 'Network',
        timestamp: new Date().toISOString()
      });
      activityIndex = (activityIndex + 1) % monitoringActivities.length;
    }, 45000); // Every 45 seconds
    
    return () => {
      if (websocket) websocket.close();
      clearInterval(metricsInterval);
      clearInterval(statsInterval);
      clearInterval(alarmsInterval);
      clearInterval(monitoringInterval);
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
        const newMetrics = response.data.nodes;
        const oldMetrics = previousMetricsRef.current;
        
        // Track status changes
        if (oldMetrics.length > 0) {
          // Collect all status changes first
          const statusChanges = [];
          
          newMetrics.forEach(newMetric => {
            const oldMetric = oldMetrics.find(m => m.node_id === newMetric.node_id);
            if (oldMetric) {
              const oldStatus = getNodeStatus(oldMetric);
              const newStatus = getNodeStatus(newMetric);
              
              // Status changed
              if (oldStatus !== newStatus) {
                let agent = 'System Monitor';
                let action = '';
                
                if (newStatus === 'critical') {
                  agent = 'Alert System';
                  action = `Node ${newMetric.node_id} status changed: NORMAL → CRITICAL (CPU: ${newMetric.cpu.toFixed(1)}%, Memory: ${newMetric.memory.toFixed(1)}%)`;
                } else if (newStatus === 'warning' && oldStatus === 'critical') {
                  agent = 'Recovery Monitor';
                  action = `Node ${newMetric.node_id} status changed: CRITICAL → WARNING (CPU: ${newMetric.cpu.toFixed(1)}%, Memory: ${newMetric.memory.toFixed(1)}%)`;
                } else if (newStatus === 'normal' && oldStatus === 'critical') {
                  agent = 'Recovery Agent';
                  action = `Node ${newMetric.node_id} status changed: CRITICAL → NORMAL (Recovered: CPU: ${newMetric.cpu.toFixed(1)}%, Memory: ${newMetric.memory.toFixed(1)}%)`;
                } else if (newStatus === 'normal' && oldStatus === 'warning') {
                  agent = 'Recovery Agent';
                  action = `Node ${newMetric.node_id} status changed: WARNING → NORMAL (Recovered: CPU: ${newMetric.cpu.toFixed(1)}%, Memory: ${newMetric.memory.toFixed(1)}%)`;
                } else if (newStatus === 'warning' && oldStatus === 'normal') {
                  agent = 'Alert System';
                  action = `Node ${newMetric.node_id} status changed: NORMAL → WARNING (CPU: ${newMetric.cpu.toFixed(1)}%, Memory: ${newMetric.memory.toFixed(1)}%)`;
                }
                
                if (action) {
                  statusChanges.push({
                    agent,
                    action,
                    target: newMetric.node_id,
                    timestamp: new Date().toISOString(),
                    statusChange: { from: oldStatus, to: newStatus }
                  });
                }
              }
            }
          });
          
          // Set all status changes with a small delay between each
          if (statusChanges.length > 0) {
            console.log(`📊 Status changes detected: ${statusChanges.length} nodes`);
            statusChanges.forEach((change, index) => {
              console.log(`  ${index + 1}. ${change.target}: ${change.statusChange.from} → ${change.statusChange.to}`);
              setTimeout(() => {
                setAgentActivity(change);
              }, index * 100); // 100ms delay between each status change
            });
          }
        }
        
        // Store current metrics for next comparison
        previousMetricsRef.current = newMetrics;
        setMetrics(newMetrics);
      }
    } catch (error) {
      console.error('Error fetching metrics:', error);
    }
  };

  const getNodeStatus = (metric) => {
    if (!metric) return 'unknown';
    const cpu = metric.cpu || 0;
    const memory = metric.memory || 0;
    if (cpu > 95 || memory > 90) return 'critical';
    if (cpu > 80 || memory > 75) return 'warning';
    return 'normal';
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
      // Get current node metrics
      const nodeMetrics = metrics.find(m => m.node_id === alarm.node_id);
      const nodeStatus = nodeMetrics ? getNodeStatus(nodeMetrics) : 'unknown';
      
      // Immediately show agent activity
      setAgentActivity({
        agent: 'Master Agent',
        action: `Analyzing ${alarm.severity} alarm on ${alarm.node_id} (Status: ${nodeStatus})`,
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
      if (nodeMetrics) {
        apiAlarm.cpu = nodeMetrics.cpu;
        apiAlarm.memory = nodeMetrics.memory;
        apiAlarm.bandwidth = nodeMetrics.bandwidth;
      }
      
      const response = await axios.post(`${API_BASE}/alarms/analyze`, apiAlarm);
      setAlarms(prev => [response.data, ...prev].slice(0, 50));
      
      // Determine specialist agent
      const agentName = response.data.agent || 'RuleBasedAnalysis';
      let specialistAgent = agentName;
      if (agentName.includes('Fixed')) {
        specialistAgent = 'Fixed Network Specialist';
      } else if (agentName.includes('Mobile')) {
        specialistAgent = 'Mobile Network Specialist';
      } else if (agentName.includes('Security')) {
        specialistAgent = 'Security Specialist';
      }
      
      // Update agent activity with result
      setAgentActivity({
        agent: specialistAgent,
        action: `Completed analysis: ${response.data.root_cause || 'Identified issue'} - Recommended: ${response.data.recommended_action || 'monitoring'}`,
        target: alarm.node_id,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error analyzing alarm:', error);
      alert(`Failed to analyze alarm: ${error.response?.data?.detail || error.message}`);
      
      // Show error in agent activity
      setAgentActivity({
        agent: 'System',
        action: `Analysis failed for ${alarm.node_id}: ${error.message}`,
        target: alarm.node_id,
        timestamp: new Date().toISOString()
      });
    }
  };

  const handleExecuteAction = async (nodeId, action, reason) => {
    try {
      // Get current node status
      const nodeMetric = metrics.find(m => m.node_id === nodeId);
      const currentStatus = nodeMetric ? getNodeStatus(nodeMetric) : 'unknown';
      
      // Show immediate agent activity
      setAgentActivity({
        agent: 'Remediation Agent',
        action: `Initiating ${action} on ${nodeId} (Status: ${currentStatus})`,
        target: nodeId,
        timestamp: new Date().toISOString(),
        actionType: action
      });

      await axios.post(`${API_BASE}/actions/execute`, {
        node_id: nodeId,
        action,
        reason
      });
      
      // Log action execution
      setTimeout(() => {
        setAgentActivity({
          agent: 'Remediation Agent',
          action: `Executed ${action} on ${nodeId}`,
          target: nodeId,
          timestamp: new Date().toISOString(),
          actionType: action
        });
      }, 500);
      
      // Simulate node restart
      if (action === 'restart') {
        // Hide node for 10 seconds
        setTopology(prev => ({
          ...prev,
          nodes: prev.nodes.map(n => 
            n.id === nodeId ? { ...n, restarting: true } : n
          )
        }));
        
        // Log restart start
        setTimeout(() => {
          setAgentActivity({
            agent: 'System',
            action: `Node ${nodeId} restarting...`,
            target: nodeId,
            timestamp: new Date().toISOString()
          });
        }, 1000);
        
        // After 10 seconds, show node in green (healthy) status
        setTimeout(() => {
          setTopology(prev => ({
            ...prev,
            nodes: prev.nodes.map(n => 
              n.id === nodeId ? { ...n, restarting: false, status: 'normal' } : n
            )
          }));
          
          // Update metrics to show healthy values
          const newCpu = 20 + Math.random() * 30;
          const newMemory = 30 + Math.random() * 20;
          
          setMetrics(prev => prev.map(m => 
            m.node_id === nodeId ? { 
              ...m, 
              cpu: newCpu,
              memory: newMemory,
              bandwidth: 400 + Math.random() * 200
            } : m
          ));
          
          // Log successful recovery
          setAgentActivity({
            agent: 'Recovery Agent',
            action: `Node ${nodeId} restarted successfully! Status: NORMAL (CPU: ${newCpu.toFixed(1)}%, Memory: ${newMemory.toFixed(1)}%)`,
            target: nodeId,
            timestamp: new Date().toISOString(),
            statusChange: { from: currentStatus, to: 'normal' }
          });
        }, 10000);
        
        alert(`✓ Node ${nodeId} restarting... (will recover in 10s)`);
      } else {
        alert(`✓ Action "${action}" executed on node ${nodeId}`);
      }
    } catch (error) {
      console.error('Error executing action:', error);
      alert(`✗ Failed to execute action: ${error.message}`);
      
      // Log error
      setAgentActivity({
        agent: 'System',
        action: `Failed to execute ${action} on ${nodeId}: ${error.message}`,
        target: nodeId,
        timestamp: new Date().toISOString()
      });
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
      </div>
      
      <div className="chat-container">
        <AgentChatPanel onSendMessage={handleAgentChatMessage} />
      </div>
    </div>
  );
}

export default App;
