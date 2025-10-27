import React from 'react';
import './StatsPanel.css';

const StatsPanel = ({ stats }) => {
  const total = stats.total_nodes || 0;
  const normal = stats.status_distribution?.normal || 0;
  const warning = stats.status_distribution?.warning || 0;
  const critical = stats.status_distribution?.critical || 0;

  const normalPercent = total > 0 ? (normal / total * 100).toFixed(1) : 0;
  const warningPercent = total > 0 ? (warning / total * 100).toFixed(1) : 0;
  const criticalPercent = total > 0 ? (critical / total * 100).toFixed(1) : 0;

  return (
    <div className="panel stats-panel">
      <div className="panel-header">Network Overview</div>
      
      <div className="panel-content">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">🌐</div>
            <div className="stat-info">
              <div className="stat-value">{total}</div>
              <div className="stat-label">Total Nodes</div>
            </div>
          </div>

          <div className="stat-card normal">
            <div className="stat-icon">✓</div>
            <div className="stat-info">
              <div className="stat-value">{normal}</div>
              <div className="stat-label">Normal</div>
              <div className="stat-percent">{normalPercent}%</div>
            </div>
          </div>

          <div className="stat-card warning">
            <div className="stat-icon">⚠</div>
            <div className="stat-info">
              <div className="stat-value">{warning}</div>
              <div className="stat-label">Warning</div>
              <div className="stat-percent">{warningPercent}%</div>
            </div>
          </div>

          <div className="stat-card critical">
            <div className="stat-icon">✕</div>
            <div className="stat-info">
              <div className="stat-value">{critical}</div>
              <div className="stat-label">Critical</div>
              <div className="stat-percent">{criticalPercent}%</div>
            </div>
          </div>
        </div>

        <div className="health-bar">
          <div className="health-bar-label">Network Health</div>
          <div className="health-bar-container">
            {normal > 0 && (
              <div 
                className="health-bar-segment normal"
                style={{width: `${normalPercent}%`}}
                title={`Normal: ${normal} nodes`}
              ></div>
            )}
            {warning > 0 && (
              <div 
                className="health-bar-segment warning"
                style={{width: `${warningPercent}%`}}
                title={`Warning: ${warning} nodes`}
              ></div>
            )}
            {critical > 0 && (
              <div 
                className="health-bar-segment critical"
                style={{width: `${criticalPercent}%`}}
                title={`Critical: ${critical} nodes`}
              ></div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatsPanel;
