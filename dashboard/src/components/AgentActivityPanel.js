import React, { useState, useEffect } from 'react';
import './AgentActivityPanel.css';

const AgentActivityPanel = ({ agentActivity }) => {
  const [agents, setAgents] = useState([
    { id: 'master', name: 'Master Agent', type: 'coordinator', status: 'idle' },
    { id: 'fixed', name: 'Fixed Network', type: 'specialist', status: 'idle' },
    { id: 'mobile', name: 'Mobile Network', type: 'specialist', status: 'idle' },
    { id: 'security', name: 'Security Agent', type: 'specialist', status: 'idle' }
  ]);

  const [activities, setActivities] = useState([]);

  useEffect(() => {
    if (agentActivity) {
      setActivities(prev => [agentActivity, ...prev].slice(0, 10));
      
      // Update agent status based on activity
      const agentName = agentActivity.agent;
      if (agentName) {
        setAgents(prev => prev.map(agent => {
          if (agentName.includes('Master') && agent.id === 'master') {
            return { ...agent, status: 'analyzing' };
          } else if (agentName.includes('Fixed') && agent.id === 'fixed') {
            return { ...agent, status: 'analyzing' };
          } else if (agentName.includes('Mobile') && agent.id === 'mobile') {
            return { ...agent, status: 'analyzing' };
          } else if (agentName.includes('Security') && agent.id === 'security') {
            return { ...agent, status: 'analyzing' };
          } else if (agentName.includes('RuleBasedAnalysis')) {
            return agent.id === 'master' ? { ...agent, status: 'active' } : agent;
          }
          return agent;
        }));

        // Reset to idle after 3 seconds
        setTimeout(() => {
          setAgents(prev => prev.map(agent => ({ ...agent, status: 'idle' })));
        }, 3000);
      }
    }
  }, [agentActivity]);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active': return '🟢';
      case 'analyzing': return '🔄';
      case 'idle': return '⚪';
      default: return '⚫';
    }
  };

  return (
    <div className="panel agent-activity-panel">
      <div className="panel-header">
        <span>Agent Activity Monitor</span>
        <span className="activity-count">{activities.length}</span>
      </div>
      
      <div className="panel-content">
        <div className="agents-status">
          {agents.map(agent => (
            <div key={agent.id} className={`agent-status ${agent.status}`}>
              <span className="agent-icon">{getStatusIcon(agent.status)}</span>
              <div className="agent-info">
                <span className="agent-name">{agent.name}</span>
                <span className="agent-type">{agent.type}</span>
              </div>
              <span className="agent-status-text">{agent.status}</span>
            </div>
          ))}
        </div>

        <div className="activity-log">
          <div className="log-header">Recent Activity</div>
          {activities.length === 0 ? (
            <div className="no-activity">No recent agent activity</div>
          ) : (
            <div className="activity-list">
              {activities.map((activity, index) => (
                <div key={index} className="activity-item">
                  <span className="activity-time">
                    {new Date(activity.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="activity-agent">{activity.agent}</span>
                  <span className="activity-action">{activity.action}</span>
                  <span className="activity-target">{activity.target}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AgentActivityPanel;
