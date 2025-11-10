import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import ConfirmModal from './ConfirmModal';
import './MetricsPanel.css';

const MetricsPanel = ({ selectedNode, metrics, onExecuteAction }) => {
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: '',
    type: 'warning',
    action: null
  });
  if (!selectedNode) {
    return (
      <div className="panel metrics-panel">
        <div className="panel-header">Node Metrics</div>
        <div className="panel-content">
          <p className="no-selection">Select a node to view metrics</p>
        </div>
      </div>
    );
  }

  const nodeMetrics = metrics.find(m => m.node_id === selectedNode.id) || {};
  const cpu = nodeMetrics.cpu || 0;
  const memory = nodeMetrics.memory || 0;
  const bandwidth = nodeMetrics.bandwidth || 0;

  const getStatus = () => {
    if (cpu > 95 || memory > 90) return 'critical';
    if (cpu > 80 || memory > 75) return 'warning';
    return 'normal';
  };

  const status = getStatus();

  const handleAction = (action) => {
    let config = {};
    
    switch (action) {
      case 'restart':
        config = {
          isOpen: true,
          title: 'Restart Node',
          message: `Are you sure you want to restart ${selectedNode.id}? This will cause a brief service interruption (approximately 10 seconds).`,
          confirmText: 'Restart',
          type: 'danger',
          action: action
        };
        break;
      case 'reroute':
        config = {
          isOpen: true,
          title: 'Reroute Traffic',
          message: `Reroute traffic away from ${selectedNode.id}? This will redirect network traffic through alternative paths.`,
          confirmText: 'Reroute',
          type: 'warning',
          action: action
        };
        break;
      case 'monitor':
        config = {
          isOpen: true,
          title: 'Increase Monitoring',
          message: `Increase monitoring frequency for ${selectedNode.id}? This will collect more detailed metrics.`,
          confirmText: 'Monitor',
          type: 'info',
          action: action
        };
        break;
      default:
        return;
    }
    
    setModalConfig(config);
  };

  const handleConfirm = () => {
    if (onExecuteAction && modalConfig.action) {
      onExecuteAction(selectedNode.id, modalConfig.action, `Manual action from dashboard`);
    }
  };

  const handleCloseModal = () => {
    setModalConfig({ ...modalConfig, isOpen: false });
  };

  return (
    <div className="panel metrics-panel">
      <div className="panel-header">
        Node Metrics
        <span className={`badge badge-${status}`}>{status}</span>
      </div>
      
      <div className="panel-content">
        <div className="node-info">
          <h4>{selectedNode.name || selectedNode.id}</h4>
          <div className="node-details">
            <div className="detail-row">
              <span className="detail-label">Type:</span>
              <span className="detail-value">{selectedNode.type}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Region:</span>
              <span className="detail-value">{selectedNode.region}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">IP:</span>
              <span className="detail-value">{selectedNode.ip}</span>
            </div>
          </div>
        </div>

        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-label">CPU Usage</div>
            <div className="metric-value" style={{color: cpu > 80 ? '#f44336' : '#4caf50'}}>
              {cpu.toFixed(1)}%
            </div>
            <div className="metric-bar">
              <div 
                className="metric-bar-fill" 
                style={{
                  width: `${cpu}%`,
                  background: cpu > 95 ? '#f44336' : cpu > 80 ? '#ff9800' : '#4caf50'
                }}
              ></div>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-label">Memory Usage</div>
            <div className="metric-value" style={{color: memory > 75 ? '#f44336' : '#4caf50'}}>
              {memory.toFixed(1)}%
            </div>
            <div className="metric-bar">
              <div 
                className="metric-bar-fill" 
                style={{
                  width: `${memory}%`,
                  background: memory > 90 ? '#f44336' : memory > 75 ? '#ff9800' : '#4caf50'
                }}
              ></div>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-label">Bandwidth</div>
            <div className="metric-value">
              {bandwidth.toFixed(0)} Mbps
            </div>
            <div className="metric-bar">
              <div 
                className="metric-bar-fill" 
                style={{
                  width: `${Math.min(bandwidth / 10, 100)}%`,
                  background: '#2196f3'
                }}
              ></div>
            </div>
          </div>
        </div>

        {status !== 'normal' && (
          <div className="actions-section">
            <div className="section-title">Recommended Actions</div>
            <div className="action-buttons">
              <button 
                className="btn btn-warning btn-small"
                onClick={() => handleAction('monitor')}
              >
                Monitor
              </button>
              <button 
                className="btn btn-primary btn-small"
                onClick={() => handleAction('reroute')}
              >
                Reroute Traffic
              </button>
              <button 
                className="btn btn-danger btn-small"
                onClick={() => handleAction('restart')}
              >
                Restart Node
              </button>
            </div>
          </div>
        )}
      </div>
      
      <ConfirmModal
        isOpen={modalConfig.isOpen}
        onClose={handleCloseModal}
        onConfirm={handleConfirm}
        title={modalConfig.title}
        message={modalConfig.message}
        confirmText={modalConfig.confirmText}
        type={modalConfig.type}
      />
    </div>
  );
};

export default MetricsPanel;
