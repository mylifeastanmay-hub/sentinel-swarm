"""
Sentinel Swarm - Master Launcher & Execution Controller (launcher.py)

Spins up the entire Sentinel Swarm architecture simultaneously:
1. FastAPI Telemetry Backend: uvicorn main:app --host 0.0.0.0 --port 8000
2. Streamlit Dashboard: streamlit run dashboard.py --server.port 8501
3. Live Edge Listener: python live_stream.py

Pipelining stdout & stderr to a unified live console, with graceful shutdown handler (Ctrl+C).
"""

import sys
import os
import time
import signal
import threading
import subprocess


def stream_reader(proc, prefix, color_code):
    """Reads stdout and stderr lines from a subprocess and prints with colorized prefix."""
    RESET = "\033[0m"
    try:
        for line in iter(proc.stdout.readline, ''):
            if not line:
                break
            clean_line = line.rstrip()
            if clean_line:
                print(f"{color_code}{prefix}{RESET} {clean_line}", flush=True)
    except Exception:
        pass


def main():
    print("==================================================")
    print("  SENTINEL SWARM - MASTER EXECUTION CONTROLLER  ")
    print("==================================================")
    print("--> Launching all 3 core services concurrently...\n")

    current_dir = os.path.dirname(os.path.abspath(__file__))
    python_exe = sys.executable

    # Define color codes for live console logging
    CYAN = "\033[96m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    RED = "\033[91m"
    RESET = "\033[0m"

    # Command 1: FastAPI Telemetry Backend
    cmd_backend = [python_exe, "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

    # Command 2: Streamlit Dashboard
    cmd_dashboard = [python_exe, "-m", "streamlit", "run", "dashboard.py", "--server.port", "8501", "--server.headless", "true"]

    # Command 3: Live Edge Listener
    cmd_mic = [python_exe, "live_stream.py"]

    processes = []
    threads = []

    try:
        # Start Process 1: FastAPI Backend
        print(f"{CYAN}[LAUNCHER]{RESET} Starting FastAPI Telemetry Backend (port 8000)...")
        p_backend = subprocess.Popen(
            cmd_backend,
            cwd=current_dir,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1
        )
        processes.append(("BACKEND-8000", p_backend))

        # Start Process 2: Streamlit Dashboard
        print(f"{CYAN}[LAUNCHER]{RESET} Starting Streamlit Guardian Dashboard (port 8501)...")
        p_dashboard = subprocess.Popen(
            cmd_dashboard,
            cwd=current_dir,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1
        )
        processes.append(("DASHBOARD-8501", p_dashboard))

        # Start Process 3: Live Edge Listener
        print(f"{CYAN}[LAUNCHER]{RESET} Starting Live Edge Microphone Listener...")
        p_mic = subprocess.Popen(
            cmd_mic,
            cwd=current_dir,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1
        )
        processes.append(("LIVE-MIC", p_mic))

        print(f"\n{GREEN}[LAUNCHER] All 3 processes launched successfully! Streaming unified telemetry...{RESET}\n")

        # Spawn output reader threads for unified master console view
        t1 = threading.Thread(target=stream_reader, args=(p_backend, "[BACKEND 8000]", CYAN), daemon=True)
        t2 = threading.Thread(target=stream_reader, args=(p_dashboard, "[DASHBOARD 8501]", GREEN), daemon=True)
        t3 = threading.Thread(target=stream_reader, args=(p_mic, "[LIVE MIC STREAM]", YELLOW), daemon=True)

        for t in [t1, t2, t3]:
            t.start()
            threads.append(t)

        # Monitor loop
        while True:
            time.sleep(0.5)

    except KeyboardInterrupt:
        print(f"\n\n{RED}=================================================={RESET}")
        print(f"{RED}  GRACEFUL SHUTDOWN SIGNAL RECEIVED (Ctrl+C)  {RESET}")
        print(f"{RED}=================================================={RESET}")
    finally:
        print(f"{YELLOW}[LAUNCHER]{RESET} Terminating child processes to prevent orphaned ports...")
        for name, proc in processes:
            if proc.poll() is None:
                print(f"{YELLOW}[LAUNCHER]{RESET} Stopping process {name} (PID: {proc.pid})...")
                try:
                    proc.terminate()
                    proc.wait(timeout=2)
                except Exception:
                    proc.kill()
        print(f"{GREEN}[LAUNCHER] Graceful shutdown complete. All ports released.{RESET}")


if __name__ == "__main__":
    main()
