# Autonomous Network Demo - Requirements

## 1. Purpose and Objectives

This document defines the functional and technical requirements for an autonomous network demo based on AI agents capable of monitoring, detecting anomalies, and suggesting recovery actions.

The simulation aims to represent a telecommunications network domain supporting critical infrastructures, characterized by high availability, low latency, and service continuity requirements.

### Main objectives:
* Simulate a multi-level network environment (core, backbone, access).
* Evaluate how AI agents can enhance monitoring and operational automation.
* Calculate network KPIs and detect real faults distinguishing them from false alarms.
* Execute a simulated self-healing cycle, with ticket opening and recommendations.
* Provide a supervision dashboard with topological view, alarms, and KPIs.
* Intra-domain and inter-domain correlation

## 2. Simulation Scope

The demo must represent a typical telecommunications infrastructure of a national or multi-service operator, with geographically distributed network components and mission-critical data transport functions.

### 2.1 Simulated Network Domain

The model will include:

* **Backbone network**: IP/MPLS backbone and high-capacity optical data transport links, with transit and routing nodes between geographical areas.
* **Access network**: peripheral sites (stations, operational headquarters, local centers) connected via radio links or fiber.
* **Core network**: central equipment, network gateways, firewalls, simulated SCADA control equipment or remote control applications.
* **Management center**: logical NOC/SOC domain from which monitoring and automatic management processes originate.

### 2.2 Network Events and Behavior

The simulation will include:

* Random or planned faults (e.g., link failure, optical degradation, router failure).
* Temporary congestion or traffic fluctuations.
* Generation of logs, metrics, and SNMP/telemetry notifications in real-time.
* Simulated automatic restoration (rerouting, backup switch, failover).

## 3. Main Use Cases

### 3.1 Intelligent Monitoring

AI agents process data flows (telemetry, KPIs, network logs) to:

* Detect deviations from normal patterns;
* Identify performance degradation;
* Predict potential faults before they impact service.

### 3.2 Alarm Classification

* Application of ML models to filter false positives due to noise or momentary variations.
* Identification of real faults based on temporal and spatial correlation of events.
* Automatic assignment of priority and technical domain (link, equipment, service).

### 3.3 Self-Healing and Recommendation

* Generation of suggested corrective actions (e.g., reroute traffic, restart interface, node isolation).
* Automatic creation of intervention tickets, with logs and estimated root cause.
* Simulation of learning loop: the agent updates its policy based on action effectiveness.

### 3.4 Visualization and Control

The monitoring dashboard must allow:

* Visualization of logical and physical topology.
* Real-time status of nodes, links, and services.
* Trend graphs of main KPIs:
  - Average latency
  - Throughput
  - Packet loss
  - Jitter
  - Availability
* Alarm panel with "Fake" / "Real" classification.
* Visualization of open tickets and AI suggestions.

### 3.5 Intra-Domain and Inter-Domain Correlation

**Intra-domain correlation differentiated by layer:**
* **Fixed network**: correlation between physical and logical events
* **Mobile network**: correlation between Radio Access Network (RAN) failures, packet core, handover, and signaling failures.
* **Data/IP network**: correlation of faults at routing level, BGP session, and congestion

**Inter-domain correlation:**
* The system must identify faults that cross different domains
* The system must identify the root cause and evaluate actions to verify and resolve issues as indicated in the self-healing section.

## 4. Functional Architecture

| Component | Function |
|-----------|----------|
| Network simulator | Generates topology, traffic, and faults in real-time. |
| AI analysis module | Applies ML/AI models to detect anomalies and classify alarms. |
| Decision engine (autonomous agent) | Formulates operational recommendations and recovery actions. |
| Dashboard and analytics | User interface to visualize network status, KPIs, and actions. |
| Simulated ticketing system | Creates tickets with logs and intervention suggestions. |

## 5. Datasets and KPIs

### Simulated datasets:
* Network metrics (SNMP, NetFlow, syslog, telemetry).
* Event history (faults, maintenance, configurations).
* Synthetic datasets for ML training and validation.

### Main KPIs:
* Average latency (ms)
* Average throughput (Gbps)
* Packet loss (%)
* MTTR (Mean Time to Repair)
* Alarm classification accuracy (fake vs real)
* Downtime avoided (%)

## 6. Expected Outputs and Deliverables

* Functional demo or interactive mock-up.
* Live dashboard or video with examples of events and AI responses.
* Simulation logs and classification outputs.
* Technical report with:
  - Logical architecture and simulated data
  - KPI analysis
  - Benefit evaluation (reduction of downtime, false positives, reaction times)
