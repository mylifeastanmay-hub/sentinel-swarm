# ??? Sentinel Swarm: Zero-Cloud Real-Time AI Security Guardian

[![PyTorch ExecuTorch](https://img.shields.io/badge/ExecuTorch-INT8_Quantized-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org/executorch/)
[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-Modern_Async-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

**Sentinel Swarm** is an on-device, zero-cloud real-time AI security engine designed to intercept and neutralize **Digital Arrest scams**, **AI voice deepfakes / audio impersonation**, and multi-channel financial coercion.

Built with **PyTorch ExecuTorch INT8 quantization**, Sentinel Swarm executes localized neural inference in <3ms on edge devices without transmitting sensitive voice buffers or messages to third-party cloud servers.

---

## ?? Key Pillars & Architecture

1. **? Zero-Cloud ExecuTorch INT8 Neural Engine (sentinel_core_v3.pte)**:
   - Ultra-compact quantized neural binary (155 KB) running 100% offline.
   - High-throughput inference consuming minimal battery and zero mobile data.
2. **?? Real-Time Digital Arrest & Scam NLP Classifier (export_hindi_scam_model.py)**:
   - Analyzes real-time voice transcripts and messages for financial coercion phrases (*"Digital Arrest"*, *"CBI Cyber Cell"*, *"Bank Account Frozen"*, *"Immediate OTP Verification"*).
   - High-precision bilingual detection calibrated for Indian and global threat vectors.
3. **??? Audio Impersonation & Deepfake Guard (udio_classifier.py)**:
   - Spectral feature extraction and synthetic voice artifact detection to prevent voice cloning wire fraud.
4. **?? Swarm Orchestrator & Live Stream (orchestrator.py, live_stream.py)**:
   - Coordinates threat detection pipelines, live audio buffer ingestion, and automated threat mitigations.
5. **?? Real-Time Security Dashboard & Telemetry API (dashboard.py, pi_server.py)**:
   - Interactive local security console visualizing intercepted threats, confidence thresholds, and telemetry logs.

---

## ?? Repository Structure

`	ext
sentinel_swarm/
+-- sentinel_core_v3.pte          # ExecuTorch INT8 core quantized neural binary
+-- hindi_scam_detector.pte       # Bilingual scam phrase classification model
+-- audio_classifier_int8.ptl     # Quantized voice deepfake detection model
+-- model.pte                     # Threat feature extraction binary
¦
+-- orchestrator.py               # Central multi-model coordination pipeline
+-- audio_classifier.py           # Deepfake voice analysis and spectral extractor
+-- api_server.py                 # Local REST & WebSocket telemetry server
+-- dashboard.py                  # Live threat monitoring dashboard
+-- live_stream.py                # Audio stream buffer processing loop
+-- main.py                       # CLI application entrypoint
+-- launcher.py                   # Automated model runner & watchdog
¦
+-- export_executorch.py          # PyTorch -> ExecuTorch compilation pipeline
+-- export_hindi_scam_model.py    # Scam NLP model training & export script
+-- export_worldmaster_model.py   # Multi-modal fusion model export script
+-- simulate_threats.ps1          # Synthetic threat injection & audit tool
+-- requirements.txt              # Python runtime dependencies
`

---

## ?? Quickstart

### 1. Prerequisites
- Python 3.10 or 3.11
- Virtual environment recommended

### 2. Installation
`ash
# Clone the repository
git clone https://github.com/mylifeastanmay-hub/sentinel-swarm.git
cd sentinel-swarm

# Create virtual environment
python -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
`

### 3. Running the Engine
Launch the core orchestrator:
`ash
python main.py
`

Launch the live security telemetry dashboard:
`ash
python dashboard.py
`

### 4. Running Threat Simulations
To inject synthetic scam audio and coercion patterns:
`powershell
powershell -ExecutionPolicy Bypass -File .\simulate_threats.ps1
`

---

## ?? Privacy by Design

Sentinel Swarm adheres to strict Zero-Trust & Zero-Knowledge principles:
- **Zero Cloud Uploads**: Audio buffers reside temporarily in volatile RAM and are overwritten immediately post-inference.
- **DPDP Act & GDPR Compliant**: No personal voice recordings, credentials, or PII ever leave the local hardware.

---

## ?? Author

**Tanmay Atul Dhoot**  
- **Program:** B.Tech in Artificial Intelligence & Machine Learning (AIML)  
- **Institution:** SVKM's NMIMS Shirpur  
- **GitHub:** [@mylifeastanmay-hub](https://github.com/mylifeastanmay-hub)
