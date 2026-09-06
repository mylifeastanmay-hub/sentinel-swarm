-- Database schema for Sentinel Swarm threat logging
CREATE TABLE IF NOT EXISTS threat_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    risk_score INT NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
    flagged_keyword VARCHAR(255),
    caller_id VARCHAR(255)
);
