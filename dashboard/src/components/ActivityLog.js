import React from 'react';
import './ActivityLog.css';

const ActivityLog = ({ activities }) => {
  const getActivityType = (action) => {
    if (action.includes('failed') || action.includes('Failed')) return 'error';
    if (action.includes('status changed:')) return 'status-change';  // Check this FIRST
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

  // Filter to show only important activities
  const isImportantActivity = (activity) => {
    const type = getActivityType(activity.action);
    const action = activity.action.toLowerCase();
    
    // Always show these types
    if (['error', 'success', 'alert', 'action', 'restart', 'status-change'].includes(type)) {
      return true;
    }
    
    // Show analysis from specialists, not routine monitoring
    if (type === 'analysis' && !action.includes('monitoring')) {
      return true;
    }
    
    // Hide routine monitoring messages
    if (type === 'monitoring' || action.includes('monitoring') || action.includes('scanning')) {
      return false;
    }
    
    return true;
  };

  const importantActivities = activities.filter(isImportantActivity);

  return (
    <div className="activity-log-panel">
      <div className="activity-log-header">
        <div className="header-title">
          <span className="header-icon">📋</span>
          <span>Recent Activity</span>
        </div>
        <div className="header-stats">
          <span className="stat-badge">
            {importantActivities.length} events
          </span>
        </div>
      </div>
      
      <div className="activity-log-content">
        {importantActivities.length === 0 ? (
          <div className="no-activity">
            <span className="monitoring-pulse">Waiting for network events...</span>
          </div>
        ) : (
          <div className="activity-list">
            {importantActivities.map((activity, index) => {
              const type = getActivityType(activity.action);
              
              // Determine status color based on the TARGET status (where it's going)
              let statusClass = '';
              const action = activity.action;
              
              // Check what status the node is transitioning TO
              if (action.includes('→ CRITICAL')) {
                // Going to critical = RED
                statusClass = 'status-critical';
              } else if (action.includes('→ WARNING')) {
                // Going to warning = ORANGE
                statusClass = 'status-warning';
              } else if (action.includes('→ NORMAL') || action.includes('Recovered')) {
                // Going to normal = GREEN
                statusClass = 'status-normal';
              }
              
              return (
                <div key={index} className={`activity-item activity-${type} ${statusClass}`}>
                  <span className="activity-status-indicator"></span>
                  <div className="activity-details">
                    <div className="activity-main">
                      <span className="activity-agent">{activity.agent}</span>
                      <span className="activity-action">{activity.action}</span>
                    </div>
                    <div className="activity-meta">
                      <span className="activity-target">
                        {activity.target}
                        {activity.statusChange && (
                          <span className="status-badge">
                            {activity.statusChange.from} → {activity.statusChange.to}
                          </span>
                        )}
                      </span>
                      <span className="activity-time">
                        {new Date(activity.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityLog;
