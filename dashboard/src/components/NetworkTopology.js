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
      .scaleExtent([0.5, 3])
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

    // Group nodes by type and sort by ID
    const nodesByType = {
      core: activeNodes.filter(n => n.type === 'core').sort((a, b) => a.id.localeCompare(b.id)),
      backbone: activeNodes.filter(n => n.type === 'backbone').sort((a, b) => a.id.localeCompare(b.id)),
      access: activeNodes.filter(n => n.type === 'access').sort((a, b) => a.id.localeCompare(b.id)),
      mobile: activeNodes.filter(n => n.type === 'mobile').sort((a, b) => a.id.localeCompare(b.id))
    };

    // Calculate center and radii for concentric circles
    const centerX = width / 2;
    const centerY = height / 2;
    const maxRadius = Math.min(width, height) / 2 - 80;
    
    // Define radii for each layer (core in center, then expanding outward)
    const radii = {
      core: 0,           // Core nodes clustered in center
      backbone: maxRadius * 0.35,
      access: maxRadius * 0.65,
      mobile: maxRadius * 0.9
    };

    // Position CORE nodes in a tight cluster at the center (smaller cluster)
    const coreClusterRadius = 45;
    nodesByType.core.forEach((node, i) => {
      const angle = (i / nodesByType.core.length) * 2 * Math.PI;
      node.fx = centerX + Math.cos(angle) * coreClusterRadius;
      node.fy = centerY + Math.sin(angle) * coreClusterRadius;
    });

    // Position BACKBONE nodes in first ring
    nodesByType.backbone.forEach((node, i) => {
      const angle = (i / nodesByType.backbone.length) * 2 * Math.PI - Math.PI / 2;
      node.fx = centerX + Math.cos(angle) * radii.backbone;
      node.fy = centerY + Math.sin(angle) * radii.backbone;
    });

    // Position ACCESS nodes in second ring
    nodesByType.access.forEach((node, i) => {
      const angle = (i / nodesByType.access.length) * 2 * Math.PI - Math.PI / 2;
      node.fx = centerX + Math.cos(angle) * radii.access;
      node.fy = centerY + Math.sin(angle) * radii.access;
    });

    // Position MOBILE nodes in outer ring
    nodesByType.mobile.forEach((node, i) => {
      const angle = (i / nodesByType.mobile.length) * 2 * Math.PI - Math.PI / 2;
      node.fx = centerX + Math.cos(angle) * radii.mobile;
      node.fy = centerY + Math.sin(angle) * radii.mobile;
    });

    // Draw concentric circles to show layers
    const circles = [
      { radius: coreClusterRadius + 20, label: 'CORE', count: nodesByType.core.length, color: '#64b5f6', glow: '#42a5f5' },
      { radius: radii.backbone, label: 'BACKBONE', count: nodesByType.backbone.length, color: '#81c784', glow: '#66bb6a' },
      { radius: radii.access, label: 'ACCESS', count: nodesByType.access.length, color: '#ffb74d', glow: '#ffa726' },
      { radius: radii.mobile, label: 'MOBILE', count: nodesByType.mobile.length, color: '#e57373', glow: '#ef5350' }
    ];

    // Add glowing background circles for depth
    circles.forEach((circle, i) => {
      g.append('circle')
        .attr('cx', centerX)
        .attr('cy', centerY)
        .attr('r', circle.radius)
        .attr('fill', 'none')
        .attr('stroke', circle.glow)
        .attr('stroke-width', 8)
        .attr('stroke-opacity', 0.05)
        .attr('class', `layer-glow-${i}`);
    });

    // Draw animated layer circles with pulsing effect
    const layerCircles = g.append('g')
      .selectAll('circle')
      .data(circles)
      .enter().append('circle')
      .attr('cx', centerX)
      .attr('cy', centerY)
      .attr('r', d => d.radius)
      .attr('fill', 'none')
      .attr('stroke', d => d.color)
      .attr('stroke-width', 2.5)
      .attr('stroke-opacity', 0.4)
      .attr('stroke-dasharray', '8,4')
      .attr('class', (d, i) => `layer-ring layer-ring-${i}`);

    // Animate the dashed circles rotation
    function rotateRings() {
      layerCircles
        .attr('stroke-dashoffset', function() {
          const current = d3.select(this).attr('stroke-dashoffset') || 0;
          return parseFloat(current) - 0.5;
        });
      requestAnimationFrame(rotateRings);
    }
    rotateRings();

    // Draw layer labels with subtle glow effect (more visible, less illuminated)
    g.append('g')
      .selectAll('text')
      .data(circles)
      .enter().append('text')
      .attr('x', centerX)
      .attr('y', d => centerY - d.radius - 15)
      .attr('text-anchor', 'middle')
      .attr('fill', d => d.color)
      .attr('font-size', '13px')
      .attr('font-weight', 'bold')
      .attr('class', 'layer-label')
      .style('filter', 'drop-shadow(0 1px 2px rgba(0,0,0,0.8))')
      .text(d => `${d.label} (${d.count})`);

    // Draw links (connections between nodes) with gradient
    const linkGroup = g.append('g').attr('class', 'links-group');
    
    // Create gradient for links
    const defs = svg.append('defs');
    const gradient = defs.append('linearGradient')
      .attr('id', 'link-gradient')
      .attr('gradientUnits', 'userSpaceOnUse');
    
    gradient.append('stop')
      .attr('offset', '0%')
      .attr('stop-color', '#64b5f6')
      .attr('stop-opacity', 0.6);
    
    gradient.append('stop')
      .attr('offset', '100%')
      .attr('stop-color', '#1976d2')
      .attr('stop-opacity', 0.2);

    linkGroup
      .selectAll('line')
      .data(activeLinks)
      .enter().append('line')
      .attr('class', 'link')
      .attr('stroke', 'url(#link-gradient)')
      .attr('stroke-width', 1.5)
      .attr('stroke-opacity', 0.3)
      .attr('x1', d => {
        const source = activeNodes.find(n => n.id === (d.source.id || d.source));
        return source ? source.fx : 0;
      })
      .attr('y1', d => {
        const source = activeNodes.find(n => n.id === (d.source.id || d.source));
        return source ? source.fy : 0;
      })
      .attr('x2', d => {
        const target = activeNodes.find(n => n.id === (d.target.id || d.target));
        return target ? target.fx : 0;
      })
      .attr('y2', d => {
        const target = activeNodes.find(n => n.id === (d.target.id || d.target));
        return target ? target.fy : 0;
      })
      .on('mouseover', function() {
        d3.select(this)
          .attr('stroke-width', 3)
          .attr('stroke-opacity', 0.8);
      })
      .on('mouseout', function() {
        d3.select(this)
          .attr('stroke-width', 1.5)
          .attr('stroke-opacity', 0.3);
      });

    // Add animated particles flowing along links
    const particleGroup = g.append('g').attr('class', 'particles-group');
    
    activeLinks.forEach((link, i) => {
      const source = activeNodes.find(n => n.id === (link.source.id || link.source));
      const target = activeNodes.find(n => n.id === (link.target.id || link.target));
      
      if (source && target && Math.random() > 0.7) { // Only show particles on 30% of links
        const particle = particleGroup.append('circle')
          .attr('r', 2)
          .attr('fill', '#64b5f6')
          .attr('opacity', 0);

        function animateParticle() {
          particle
            .attr('cx', source.fx)
            .attr('cy', source.fy)
            .attr('opacity', 0)
            .transition()
            .duration(2000 + Math.random() * 2000)
            .ease(d3.easeLinear)
            .attr('cx', target.fx)
            .attr('cy', target.fy)
            .attr('opacity', 0.8)
            .transition()
            .duration(500)
            .attr('opacity', 0)
            .on('end', animateParticle);
        }
        
        setTimeout(() => animateParticle(), Math.random() * 3000);
      }
    });

    // Draw nodes with enhanced visuals
    const nodeGroup = g.append('g').attr('class', 'nodes-group');
    
    const node = nodeGroup
      .selectAll('g')
      .data(activeNodes)
      .enter().append('g')
      .attr('class', 'node')
      .attr('transform', d => `translate(${d.fx},${d.fy})`)
      .attr('opacity', 0);

    // Animate nodes entrance
    node.transition()
      .duration(800)
      .delay((d, i) => i * 20)
      .attr('opacity', 1);

    // Add outer glow ring for each node (all same size) - matches node status color
    node.append('circle')
      .attr('r', 20)
      .attr('fill', 'none')
      .attr('stroke', d => getNodeColor(d, metrics))
      .attr('stroke-width', 2)
      .attr('stroke-opacity', 0.2)
      .attr('class', 'node-glow');

    // Main node circle with gradient fill (all same size - 14px like mobile)
    node.append('circle')
      .attr('r', 14)
      .attr('fill', d => {
        const color = getNodeColor(d, metrics);
        // Create radial gradient for each node
        const gradientId = `node-gradient-${d.id}`;
        const nodeGradient = defs.append('radialGradient')
          .attr('id', gradientId);
        
        nodeGradient.append('stop')
          .attr('offset', '0%')
          .attr('stop-color', d3.color(color).brighter(0.5));
        
        nodeGradient.append('stop')
          .attr('offset', '100%')
          .attr('stop-color', color);
        
        return `url(#${gradientId})`;
      })
      .attr('stroke', d => {
        // Selected nodes get gold border, otherwise match the fill color
        if (selectedNode && selectedNode.id === d.id) return '#ffd700';
        return getNodeColor(d, metrics);
      })
      .attr('stroke-width', d => selectedNode && selectedNode.id === d.id ? 4 : 3)
      .attr('class', 'node-circle')
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        onNodeClick(d);
      })
      .on('mouseover', function(event, d) {
        const nodeGroup = d3.select(this.parentNode);
        
        nodeGroup.select('.node-circle')
          .transition()
          .duration(200)
          .attr('stroke-width', 5)
          .attr('r', 18);
        
        nodeGroup.select('.node-glow')
          .transition()
          .duration(200)
          .attr('stroke-opacity', 0.6)
          .attr('stroke-width', 4);
      })
      .on('mouseout', function(event, d) {
        if (!selectedNode || selectedNode.id !== d.id) {
          const nodeGroup = d3.select(this.parentNode);
          
          nodeGroup.select('.node-circle')
            .transition()
            .duration(200)
            .attr('stroke-width', 3)
            .attr('r', 14);
          
          nodeGroup.select('.node-glow')
            .transition()
            .duration(200)
            .attr('stroke-opacity', 0.2)
            .attr('stroke-width', 2);
        }
      });

    // Add pulsing animation for critical nodes
    node.each(function(d) {
      const nodeMetrics = metrics.find(m => m.node_id === d.id);
      if (nodeMetrics && (nodeMetrics.cpu > 95 || nodeMetrics.memory > 90)) {
        d3.select(this).select('.node-glow')
          .attr('class', 'node-glow node-critical-pulse');
      }
    });

    // Node labels - show ID number inside circle (all same size)
    node.append('text')
      .text(d => {
        // Extract number from ID (e.g., "core-1" -> "1")
        const match = d.id.match(/\d+/);
        return match ? match[0] : d.id;
      })
      .attr('x', 0)
      .attr('y', 5)
      .attr('text-anchor', 'middle')
      .attr('fill', '#ffffff')
      .attr('font-size', '11px')
      .attr('font-weight', 'bold')
      .attr('class', 'node-label')
      .style('pointer-events', 'none');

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
