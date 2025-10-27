import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import './AgentChatPanel.css';

const API_BASE = 'http://localhost:8000/api/v1';

const AgentChatPanel = ({ onSendMessage }) => {
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'system',
      content: 'NOC Agent Interface initialized. Type commands to query network status.',
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!inputValue.trim()) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: inputValue,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    const query = inputValue;
    setInputValue('');
    setIsTyping(true);

    try {
      const response = await axios.post(`${API_BASE}/agent/chat`, {
        message: query
      });
      
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        type: 'agent',
        content: response.data.response,
        timestamp: new Date()
      }]);
    } catch (error) {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        type: 'agent',
        content: 'Error: Unable to process query. Please try again.',
        timestamp: new Date()
      }]);
    } finally {
      setIsTyping(false);
    }

    if (onSendMessage) {
      onSendMessage(query);
    }
  };

  const generateAgentResponse = (query) => {
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('status') || lowerQuery.includes('health')) {
      return 'Network Status: 60 nodes operational. 7 warnings, 2 critical alerts. Overall health: 88%. Recommend monitoring backbone-20 and core-8.';
    } else if (lowerQuery.includes('alarm') || lowerQuery.includes('alert')) {
      return 'Active Alarms: 9 total. High CPU on core-8 (93.8%), backbone-20 (83.2%). Memory warnings on access-35, access-42. All within manageable thresholds.';
    } else if (lowerQuery.includes('performance') || lowerQuery.includes('metric')) {
      return 'Performance Summary: Avg CPU: 45.2%, Avg Memory: 52.1%, Network utilization: 67%. Peak traffic in north region. No bottlenecks detected.';
    } else if (lowerQuery.includes('help') || lowerQuery.includes('command')) {
      return 'Available commands: "network status", "show alarms", "performance report", "node health", "traffic analysis", "correlation check".';
    } else {
      return `Processing query: "${query}". Network analysis complete. No immediate issues detected. Use "help" for available commands.`;
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="panel agent-chat-panel">
      <div className="panel-header">
        <span>NOC Agent Interface</span>
        <div className="chat-status">
          <span className="status-indicator online"></span>
          <span>Online</span>
        </div>
      </div>
      
      <div className="panel-content">
        <div className="chat-messages">
          {messages.map(message => (
            <div key={message.id} className={`message ${message.type}`}>
              <div className="message-header">
                <span className="message-sender">
                  {message.type === 'user' ? 'NOC Operator' : 'Network Agent'}
                </span>
                <span className="message-time">
                  {message.timestamp.toLocaleTimeString()}
                </span>
              </div>
              <div className="message-content">{message.content}</div>
            </div>
          ))}
          
          {isTyping && (
            <div className="message agent typing">
              <div className="message-header">
                <span className="message-sender">Network Agent</span>
                <span className="message-time">typing...</span>
              </div>
              <div className="message-content">
                <div className="typing-indicator">
                  <span></span><span></span><span></span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        
        <div className="chat-input">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Enter network query or command..."
            className="chat-input-field"
          />
          <button 
            onClick={handleSend}
            className="chat-send-button"
            disabled={!inputValue.trim()}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
};

export default AgentChatPanel;
