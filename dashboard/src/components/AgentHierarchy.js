import React, { useState, useEffect } from 'react';
import './AgentHierarchy.css';

const AgentHierarchy = ({ agents, recentActivity }) => {
  const [activeAgents, setActiveAgents] = useState(new Set());

  useEffect(() => {
    if (recentActivity && recentActivity.agent) {
      const agentName = recentActivity.agent.toLowerCase();
      
      // Map agent names to IDs
      let agentId = null;
      if (agentName.includes('master') || agentName.includes('rulebased')) {
        agentId = 'master';
      } else if (agentName.includes('fixed')) {
        agentId = 'fixed';
      } else if (agentName.includes('mobile')) {
        agentId = 'mobile';
      } else if (agentName.includes('security')) {
        agentId = 'security';
      } else if (agentName.includes('autonomous') || agentName.includes('remediation') || agentName.includes('recovery')) {
        // These agents trigger the master agent
        agentId = 'master';
      }

      if (agentId) {
        setActiveAgents(prev => new Set(prev).add(agentId));
        
        // Remove after 3 seconds
        setTimeout(() => {
          setActiveAgents(prev => {
            const newSet = new Set(prev);
            newSet.delete(agentId);
            return newSet;
          });
        }, 3000);
      }
    }
  }, [recentActivity]);

  const masterAgent = agents.find(a => a.id === 'master');
  const specialistAgents = agents.filter(a => a.id !== 'master');

  const getAgentIcon = (agentId) => {
    switch (agentId) {
      case 'master': return 'MA';
      case 'fixed': return 'FN';
      case 'mobile': return 'MN';
      case 'security': return 'SA';
      default: return 'AG';
    }
  };

  return (
    <div className="agent-hierarchy-compact">
      <div className="hierarchy-title">
        <span>Agent Network</span>
      </div>
      
      <div className="hierarchy-diagram">
        {/* Master Agent - Top */}
        <div className="hierarchy-level coordinator-level">
          <div className="level-label">Coordinator</div>
          <div 
            className={`agent-node master ${activeAgents.has('master') ? 'active' : ''}`}
            title={masterAgent?.name}
          >
            <span className="agent-icon">{getAgentIcon('master')}</span>
            <span className="agent-name">{masterAgent?.name}</span>
            <div className="pulse-ring"></div>
          </div>
        </div>

        {/* Connection Lines */}
        <div className="connection-lines">
          <svg width="100%" height="60" className="hierarchy-svg">
            <line x1="50%" y1="0" x2="16.66%" y2="60" className="connection-line" />
            <line x1="50%" y1="0" x2="50%" y2="60" className="connection-line" />
            <line x1="50%" y1="0" x2="83.33%" y2="60" className="connection-line" />
          </svg>
        </div>

        {/* Specialist Agents - Bottom */}
        <div className="hierarchy-level specialists-level">
          <div className="level-label">Specialists</div>
          <div className="specialists-row">
            {specialistAgents.map(agent => (
              <div 
                key={agent.id}
                className={`agent-node specialist ${activeAgents.has(agent.id) ? 'active' : ''}`}
                title={agent.name}
              >
                <span className="agent-icon">{getAgentIcon(agent.id)}</span>
                <span className="agent-name">{agent.name}</span>
                <div className="pulse-ring"></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="hierarchy-legend">
        <div className="legend-item">
          <div className="legend-dot active"></div>
          <span>Active</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot"></div>
          <span>Idle</span>
        </div>
      </div>
    </div>
  );
};

export default AgentHierarchy;
