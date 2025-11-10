import React from 'react';
import './AgentCard.css';

const AgentCard = ({ agent, isCoordinator = false }) => {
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
    <div 
      className={`agent-card ${agent.status} ${isCoordinator ? 'coordinator' : 'specialist'}`}
      style={{ borderTopColor: getStatusColor(agent.status) }}
    >
      <div className="agent-card-header">
        <div className="agent-title">
          <span className="agent-icon-large">{getStatusIcon(agent.status)}</span>
          <div className="agent-title-text">
            <h3>{agent.name}</h3>
            <span className="agent-type">{isCoordinator ? 'Coordinator' : 'Specialist'}</span>
          </div>
        </div>
        <div className="agent-metrics">
          <div className="metric-badge">
            <span className="metric-value">{agent.actionCount}</span>
            <span className="metric-label">Actions</span>
          </div>
        </div>
      </div>
      
      <div className="agent-card-body">
        <div className="status-indicator">
          <span 
            className="status-dot"
            style={{ backgroundColor: getStatusColor(agent.status) }}
          ></span>
          <span 
            className="status-text"
            style={{ color: getStatusColor(agent.status) }}
          >
            {agent.status.toUpperCase()}
          </span>
        </div>
        
        <div className="current-action">
          <span className="action-label">Current Activity:</span>
          <span className="action-text">{agent.lastAction}</span>
        </div>
      </div>

      {agent.status !== 'monitoring' && (
        <div className="agent-activity-indicator">
          <div className="activity-pulse"></div>
        </div>
      )}
    </div>
  );
};

export default AgentCard;
