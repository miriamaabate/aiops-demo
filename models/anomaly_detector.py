#!/usr/bin/env python3
"""Simple rule-based anomaly detection (no ML dependencies)"""

import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class AnomalyDetector:
    """Rule-based anomaly detection for network metrics"""
    
    def __init__(self):
        self.thresholds = {
            "cpu_warning": 80,
            "cpu_critical": 95,
            "memory_warning": 75,
            "memory_critical": 90,
            "bandwidth_low": 150,
            "latency_high": 50
        }
        logger.info("✓ Rule-based Anomaly Detector initialized")
    
    def detect_anomaly(self, metrics: dict) -> int:
        """Detect if metrics are anomalous
        
        Args:
            metrics: Dict with cpu, memory, bandwidth, latency
            
        Returns:
            -1 for anomaly, 1 for normal
        """
        cpu = metrics.get("cpu", 0)
        memory = metrics.get("memory", 0)
        bandwidth = metrics.get("bandwidth", 500)
        latency = metrics.get("latency", 10)
        
        # Check for anomalies
        if cpu > self.thresholds["cpu_critical"]:
            return -1
        if memory > self.thresholds["memory_critical"]:
            return -1
        if bandwidth < self.thresholds["bandwidth_low"] and cpu > 70:
            return -1
        if latency > self.thresholds["latency_high"]:
            return -1
        
        return 1
    
    def classify_alarm(self, features: list) -> tuple:
        """Classify alarm as real or false positive
        
        Args:
            features: List of [cpu, memory, bandwidth]
            
        Returns:
            (prediction, confidence) where prediction is 0 (false) or 1 (real)
        """
        cpu, memory, bandwidth = features[0], features[1], features[2]
        
        # Real alarm conditions
        if cpu > self.thresholds["cpu_critical"] or memory > self.thresholds["memory_critical"]:
            return (1, 0.95)  # High confidence real alarm
        
        if cpu > self.thresholds["cpu_warning"] and memory > self.thresholds["memory_warning"]:
            return (1, 0.85)  # Medium-high confidence real alarm
        
        if bandwidth < self.thresholds["bandwidth_low"] and cpu > 70:
            return (1, 0.80)  # Medium confidence real alarm
        
        # Likely false positive
        if cpu < self.thresholds["cpu_warning"] and memory < self.thresholds["memory_warning"]:
            return (0, 0.90)  # High confidence false positive
        
        # Borderline case
        return (1, 0.60)  # Low confidence real alarm
    
    def get_anomaly_score(self, metrics: dict) -> float:
        """Get anomaly score (lower = more anomalous)
        
        Args:
            metrics: Dict with cpu, memory, bandwidth
            
        Returns:
            Anomaly score between -1 and 1
        """
        cpu = metrics.get("cpu", 0)
        memory = metrics.get("memory", 0)
        bandwidth = metrics.get("bandwidth", 500)
        
        # Calculate normalized score
        cpu_score = (100 - cpu) / 100
        memory_score = (100 - memory) / 100
        bandwidth_score = bandwidth / 1000
        
        # Weighted average
        score = (cpu_score * 0.4 + memory_score * 0.4 + bandwidth_score * 0.2)
        
        # Convert to range [-1, 1] where negative is anomalous
        return (score * 2) - 1
    
    def get_severity(self, metrics: dict) -> str:
        """Get alarm severity level
        
        Returns: "normal", "warning", "critical"
        """
        cpu = metrics.get("cpu", 0)
        memory = metrics.get("memory", 0)
        
        if cpu > self.thresholds["cpu_critical"] or memory > self.thresholds["memory_critical"]:
            return "critical"
        elif cpu > self.thresholds["cpu_warning"] or memory > self.thresholds["memory_warning"]:
            return "warning"
        else:
            return "normal"

def main():
    """Test the detector"""
    logger.info("=" * 60)
    logger.info("Testing Rule-Based Anomaly Detector")
    logger.info("=" * 60)
    
    detector = AnomalyDetector()
    
    test_cases = [
        {"cpu": 30, "memory": 40, "bandwidth": 500, "expected": "normal"},
        {"cpu": 95, "memory": 90, "bandwidth": 100, "expected": "critical anomaly"},
        {"cpu": 85, "memory": 70, "bandwidth": 400, "expected": "warning"},
        {"cpu": 75, "memory": 78, "bandwidth": 300, "expected": "borderline"}
    ]
    
    for test in test_cases:
        anomaly = detector.detect_anomaly(test)
        classification, confidence = detector.classify_alarm([test["cpu"], test["memory"], test["bandwidth"]])
        score = detector.get_anomaly_score(test)
        severity = detector.get_severity(test)
        
        logger.info(f"\nTest: {test['expected']}")
        logger.info(f"  Metrics: CPU={test['cpu']}%, Memory={test['memory']}%, BW={test['bandwidth']}Mbps")
        logger.info(f"  Anomaly: {'YES' if anomaly == -1 else 'NO'}")
        logger.info(f"  Classification: {'REAL' if classification else 'FALSE'} (confidence: {confidence:.2f})")
        logger.info(f"  Score: {score:.2f}")
        logger.info(f"  Severity: {severity}")
    
    logger.info("\n" + "=" * 60)
    logger.info("✓ Detector test complete!")
    logger.info("=" * 60)

if __name__ == "__main__":
    main()
