import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import './NetworkTopology.css';

const NetworkTopology = ({ topology, metrics, onNodeClick, selectedNode }) => {
  const svgRef = useRef();

  useEffect(() => {
    if (!topology.nodes || topology.nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    const g = svg.append('g');

    // Zoom behavior
    const zoom = d3.zoom()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    // Filter out restarting nodes
    const activeNodes = topology.nodes.filter(n => !n.restarting);
    const activeNodeIds = new Set(activeNodes.map(n => n.id));
    const activeLinks = topology.links.filter(l => 
      activeNodeIds.has(l.source.id || l.source) && 
      activeNodeIds.has(l.target.id || l.target)
    );

    // Create simulation
    const simulation = d3.forceSimulation(activeNodes)
      .force('link', d3.forceLink(activeLinks).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    // Draw links
    const link = g.append('g')
      .selectAll('line')
      .data(activeLinks)
      .enter().append('line')
      .attr('class', 'link')
      .attr('stroke', '#4a5568')
      .attr('stroke-width', d => Math.sqrt(d.bandwidth) / 10);

    // Draw nodes
    const node = g.append('g')
      .selectAll('g')
      .data(activeNodes)
      .enter().append('g')
      .attr('class', 'node')
      .call(d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended));

    // Node circles
    node.append('circle')
      .attr('r', d => {
        if (d.type === 'core') return 20;
        if (d.type === 'backbone') return 15;
        if (d.type === 'mobile') return 12;
        return 10;
      })
      .attr('fill', d => getNodeColor(d, metrics))
      .attr('stroke', d => selectedNode && selectedNode.id === d.id ? '#ffd700' : '#2d3748')
      .attr('stroke-width', d => selectedNode && selectedNode.id === d.id ? 3 : 2)
      .on('click', (event, d) => {
        event.stopPropagation();
        onNodeClick(d);
      });

    // Node labels
    node.append('text')
      .text(d => d.name || d.id)
      .attr('x', 0)
      .attr('y', 30)
      .attr('text-anchor', 'middle')
      .attr('fill', '#e0e0e0')
      .attr('font-size', '10px');

    // Update positions on tick
    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);

      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    // Drag functions
    function dragstarted(event, d) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event, d) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event, d) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    return () => {
      simulation.stop();
    };
  }, [topology, metrics, selectedNode, onNodeClick]);

  const getNodeColor = (node, metrics) => {
    // Force green for nodes with status 'normal' (after restart)
    if (node.status === 'normal') return '#4caf50'; // Green
    
    const nodeMetrics = metrics.find(m => m.node_id === node.id);
    if (!nodeMetrics) return '#718096';

    const cpu = nodeMetrics.cpu || 0;
    const memory = nodeMetrics.memory || 0;

    if (cpu > 95 || memory > 90) return '#f44336'; // Critical - red
    if (cpu > 80 || memory > 75) return '#ff9800'; // Warning - orange
    return '#4caf50'; // Normal - green
  };

  return (
    <div className="topology-container">
      <div className="topology-header">
        <h3>Network Topology</h3>
        <div className="topology-legend">
          <div className="legend-item">
            <div className="legend-color" style={{background: '#4caf50'}}></div>
            <span>Normal</span>
          </div>
          <div className="legend-item">
            <div className="legend-color" style={{background: '#ff9800'}}></div>
            <span>Warning</span>
          </div>
          <div className="legend-item">
            <div className="legend-color" style={{background: '#f44336'}}></div>
            <span>Critical</span>
          </div>
        </div>
      </div>
      <svg ref={svgRef} width="100%" height="100%"></svg>
    </div>
  );
};

export default NetworkTopology;
