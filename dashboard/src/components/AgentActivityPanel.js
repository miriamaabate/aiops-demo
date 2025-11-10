import React, { useState, useEffect } from 'react';
import AgentHierarchy from './AgentHierarchy';
import ActivityLog from './ActivityLog';
import './AgentActivityPanel.css';

const AgentActivityPanel = ({ agentActivity }) => {
  const [agents, setAgents] = useState([
    { id: 'master', name: 'Master Agent', type: 'coordinator', status: 'monitoring', lastAction: 'Monitoring network', actionCount: 0 },
    { id: 'fixed', name: 'Fixed Network', type: 'specialist', status: 'monitoring', lastAction: 'Monitoring core/backbone', actionCount: 0 },
    { id: 'mobile', name: 'Mobile Network', type: 'specialist', status: 'monitoring', lastAction: 'Monitoring mobile nodes', actionCount: 0 },
    { id: 'security', name: 'Security Agent', type: 'specialist', status: 'monitoring', lastAction: 'Monitoring security', actionCount: 0 }
  ]);

  const [activities, setActivities] = useState([]);

  // Simulate continuous monitoring activity
  useEffect(() => {
    const agentIds = ['master', 'fixed', 'mobile', 'security'];
    const monitoringActions = [
      'Scanning network health',
      'Checking node metrics',
      'Analyzing traffic patterns',
      'Monitoring thresholds',
      'Validating connections'
    ];
    
    const monitoringInterval = setInterval(() => {
      const randomAgentId = agentIds[Math.floor(Math.random() * agentIds.length)];
      
      setAgents(prev => prev.map(agent => {
        if (agent.id === randomAgentId) {
          return {
            ...agent,
            status: 'scanning',
            lastAction: monitoringActions[Math.floor(Math.random() * monitoringActions.length)]
          };
        }
        return agent;
      }));

      setTimeout(() => {
        setAgents(prev => prev.map(agent => 
          agent.id === randomAgentId ? { ...agent, status: 'monitoring' } : agent
        ));
      }, 2000);
    }, 5000);

    return () => clearInterval(monitoringInterval);
  }, []);

  useEffect(() => {
    if (agentActivity) {
      // Add to activity log with enhanced info
      const enhancedActivity = {
        ...agentActivity,
        timestamp: agentActivity.timestamp || new Date().toISOString(),
        type: getActivityType(agentActivity.action)
      };
      
      setActivities(prev => [enhancedActivity, ...prev].slice(0, 15));
      
      // Update agent status based on activity
      const agentName = agentActivity.agent;
      const action = agentActivity.action;
      
      if (agentName) {
        setAgents(prev => prev.map(agent => {
          let updatedAgent = { ...agent };
          
          if (agentName.includes('Master') && agent.id === 'master') {
            updatedAgent.status = 'analyzing';
            updatedAgent.lastAction = action;
            updatedAgent.actionCount += 1;
          } else if (agentName.includes('Fixed') && agent.id === 'fixed') {
            updatedAgent.status = 'analyzing';
            updatedAgent.lastAction = action;
            updatedAgent.actionCount += 1;
          } else if (agentName.includes('Mobile') && agent.id === 'mobile') {
            updatedAgent.status = 'analyzing';
            updatedAgent.lastAction = action;
            updatedAgent.actionCount += 1;
          } else if (agentName.includes('Security') && agent.id === 'security') {
            updatedAgent.status = 'analyzing';
            updatedAgent.lastAction = action;
            updatedAgent.actionCount += 1;
          } else if (agentName.includes('System') && action.includes('Executing')) {
            updatedAgent.status = 'executing';
            updatedAgent.lastAction = action;
            updatedAgent.actionCount += 1;
          } else if (agentName.includes('RuleBasedAnalysis') && agent.id === 'master') {
            updatedAgent.status = 'active';
            updatedAgent.lastAction = action;
            updatedAgent.actionCount += 1;
          }
          
          return updatedAgent;
        }));

        // Reset to monitoring after 4 seconds
        setTimeout(() => {
          setAgents(prev => prev.map(agent => ({ 
            ...agent, 
            status: 'monitoring',
            lastAction: agent.lastAction.includes('Monitoring') ? agent.lastAction : 'Monitoring network'
          })));
        }, 4000);
      }
    }
  }, [agentActivity]);

  const getActivityType = (action) => {
    if (action.includes('failed') || action.includes('Failed')) return 'error';
    if (action.includes('recovered') || action.includes('successfully') || action.includes('NORMAL')) return 'success';
    if (action.includes('CRITICAL') || action.includes('became')) return 'alert';
    if (action.includes('Analyzing') || action.includes('analysis')) return 'analysis';
    if (action.includes('Executing') || action.includes('Initiating') || action.includes('Executed')) return 'action';
    if (action.includes('restarting') || action.includes('restart')) return 'restart';
    if (action.includes('Monitoring') || action.includes('Scanning')) return 'monitoring';
    if (action.includes('improved') || action.includes('degraded')) return 'status-change';
    if (action.includes('Completed')) return 'success';
    return 'info';
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active': return '🟢';
      case 'analyzing': return '🔍';
      case 'executing': return '⚡';
      case 'scanning': return '📡';
      case 'monitoring': return '👁️';
      default: return '⚪';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return '#4CAF50';
      case 'analyzing': return '#FF9800';
      case 'executing': return '#E91E63';
      case 'scanning': return '#2196F3';
      case 'monitoring': return '#9E9E9E';
      default: return '#666';
    }
  };

  return (
    <div className="agent-activity-container">
      {/* Compact Agent Hierarchy */}
      <div className="agent-hierarchy-section">
        <AgentHierarchy agents={agents} recentActivity={agentActivity} />
      </div>

      {/* Activity Log */}
      <div className="activity-log-section">
        <ActivityLog activities={activities} />
      </div>
    </div>
  );
};

export default AgentActivityPanel;
