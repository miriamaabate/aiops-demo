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

  const handleAnalyze = (alarm) => {
    if (onAnalyze) {
      onAnalyze(alarm);
    }
  };

  // Group alarms by node_id
  const groupedAlarms = alarms.reduce((acc, alarm) => {
    const nodeId = alarm.node_id;
    if (!acc[nodeId]) {
      acc[nodeId] = {
        node_id: nodeId,
        node_name: alarm.node_name,
        node_type: alarm.node_type,
        region: alarm.region,
        timestamp: alarm.timestamp,
        alarms: [],
        severity: 'warning'
      };
    }
    acc[nodeId].alarms.push({
      type: alarm.type,
      severity: alarm.severity,
      threshold: alarm.threshold,
      value: alarm.value
    });
    // Set highest severity
    if (alarm.severity === 'critical') {
      acc[nodeId].severity = 'critical';
    }
    return acc;
  }, {});

  const groupedAlarmsList = Object.values(groupedAlarms);

  return (
    <div className="panel alarm-panel">
      <div className="panel-header">
        Network Alarms
        <span className="alarm-count">{groupedAlarmsList.length}</span>
      </div>
      
      <div className="panel-content">
        {groupedAlarmsList.length === 0 ? (
          <div className="no-alarms">
            <p>No active alarms</p>
            <p className="hint">Alarms will appear when nodes exceed thresholds</p>
          </div>
        ) : (
          <div className="alarm-list">
            {groupedAlarmsList.map((groupedAlarm, index) => (
              <div 
                key={index} 
                className={`alarm-item ${expandedAlarm === index ? 'expanded' : ''}`}
                onClick={() => toggleAlarm(index)}
              >
                <div className="alarm-header">
                  <div className="alarm-title">
                    <span className={`badge badge-${groupedAlarm.severity || 'info'}`}>
                      {groupedAlarm.alarms.map(a => a.type).join(', ')}
                    </span>
                    <span className="alarm-node">{groupedAlarm.node_name || groupedAlarm.node_id}</span>
                  </div>
                  <span className="alarm-time">
                    {groupedAlarm.timestamp ? new Date(groupedAlarm.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString()}
                  </span>
                </div>

                {expandedAlarm === index && (
                  <div className="alarm-details">
                    {/* Raw alarm details */}
                    {groupedAlarm.alarms && !groupedAlarm.agent && (
                      <>
                        {groupedAlarm.alarms.map((alarm, i) => (
                          <div key={i} className="alarm-section">
                            <div className="section-label">{alarm.type}:</div>
                            <div className="section-value">
                              {alarm.severity} - {alarm.value.toFixed(1)} (threshold: {alarm.threshold})
                            </div>
                          </div>
                        ))}
                        <div className="alarm-section">
                          <div className="section-label">Node:</div>
                          <div className="section-value">{groupedAlarm.node_type} - {groupedAlarm.region}</div>
                        </div>
                        <button 
                          className="analyze-button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAnalyze(groupedAlarm);
                          }}
                        >
                          🤖 Analyze with AI
                        </button>
                      </>
                    )}

                    {/* AI-analyzed alarm details */}
                    {groupedAlarm.agent && (
                      <>
                    <div className="alarm-section">
                      <div className="section-label">Agent:</div>
                      <div className="section-value">{groupedAlarm.agent || 'N/A'}</div>
                    </div>

                    {groupedAlarm.metrics && (
                      <div className="alarm-section">
                        <div className="section-label">Metrics:</div>
                        <div className="metrics-summary">
                          <span>CPU: {groupedAlarm.metrics.cpu?.toFixed(1)}%</span>
                          <span>Memory: {groupedAlarm.metrics.memory?.toFixed(1)}%</span>
                          <span>Status: {groupedAlarm.metrics.status}</span>
                        </div>
                      </div>
                    )}

                    {groupedAlarm.correlation && (
                      <div className="alarm-section">
                        <div className="section-label">Correlation:</div>
                        <div className="section-value">
                          {groupedAlarm.correlation.correlation} 
                          ({groupedAlarm.correlation.affected_count} nodes affected)
                        </div>
                      </div>
                    )}

                    {groupedAlarm.analysis && (
                      <div className="alarm-section">
                        <div className="section-label">Analysis:</div>
                        <div className="section-value analysis-text">
                          {groupedAlarm.analysis}
                        </div>
                      </div>
                    )}

                    {groupedAlarm.recommended_action && groupedAlarm.recommended_action !== 'none' && (
                      <div className="alarm-actions">
                        <button 
                          className="btn btn-success btn-small"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleExecuteAction(groupedAlarm);
                          }}
                        >
                          Execute: {groupedAlarm.recommended_action}
                        </button>
                      </div>
                    )}
                    </>
                    )}

                    {/* AI-analyzed alarm details */}
                    {alarm.agent && (
                      <>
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
                    </>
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
