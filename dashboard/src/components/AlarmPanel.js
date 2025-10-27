import React, { useState } from 'react';
import './AlarmPanel.css';

const AlarmPanel = ({ alarms, onAnalyze, onExecuteAction }) => {
  const [expandedAlarm, setExpandedAlarm] = useState(null);

  const toggleAlarm = (index) => {
    setExpandedAlarm(expandedAlarm === index ? null : index);
  };

  const handleExecuteAction = (alarm) => {
    const action = alarm.recommended_action || 'monitor';
    if (onExecuteAction) {
      onExecuteAction(alarm.node_id, action, 'AI recommended action');
    }
  };

  return (
    <div className="panel alarm-panel">
      <div className="panel-header">
        AI Alarm Analysis
        <span className="alarm-count">{alarms.length}</span>
      </div>
      
      <div className="panel-content">
        {alarms.length === 0 ? (
          <div className="no-alarms">
            <p>No alarms analyzed yet</p>
            <p className="hint">Alarms will appear here when nodes exceed thresholds</p>
          </div>
        ) : (
          <div className="alarm-list">
            {alarms.map((alarm, index) => (
              <div 
                key={index} 
                className={`alarm-item ${expandedAlarm === index ? 'expanded' : ''}`}
                onClick={() => toggleAlarm(index)}
              >
                <div className="alarm-header">
                  <div className="alarm-title">
                    <span className={`badge badge-${alarm.domain || 'info'}`}>
                      {alarm.domain || 'unknown'}
                    </span>
                    <span className="alarm-node">{alarm.node_id}</span>
                  </div>
                  <span className="alarm-time">
                    {new Date().toLocaleTimeString()}
                  </span>
                </div>

                {expandedAlarm === index && (
                  <div className="alarm-details">
                    <div className="alarm-section">
                      <div className="section-label">Agent:</div>
                      <div className="section-value">{alarm.agent || 'N/A'}</div>
                    </div>

                    {alarm.metrics && (
                      <div className="alarm-section">
                        <div className="section-label">Metrics:</div>
                        <div className="metrics-summary">
                          <span>CPU: {alarm.metrics.cpu?.toFixed(1)}%</span>
                          <span>Memory: {alarm.metrics.memory?.toFixed(1)}%</span>
                          <span>Status: {alarm.metrics.status}</span>
                        </div>
                      </div>
                    )}

                    {alarm.correlation && (
                      <div className="alarm-section">
                        <div className="section-label">Correlation:</div>
                        <div className="section-value">
                          {alarm.correlation.correlation} 
                          ({alarm.correlation.affected_count} nodes affected)
                        </div>
                      </div>
                    )}

                    {alarm.analysis && (
                      <div className="alarm-section">
                        <div className="section-label">Analysis:</div>
                        <div className="section-value analysis-text">
                          {alarm.analysis}
                        </div>
                      </div>
                    )}

                    {alarm.recommended_action && alarm.recommended_action !== 'none' && (
                      <div className="alarm-actions">
                        <button 
                          className="btn btn-success btn-small"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleExecuteAction(alarm);
                          }}
                        >
                          Execute: {alarm.recommended_action}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AlarmPanel;
