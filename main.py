"""
Sentinel Swarm - Production Telemetry & Auto-Update FastAPI Server (main.py)

Endpoints:
- POST /api/v1/telemetry: Ingests live threat logs & call activity, validates risk_score and duration as int,
  parses analytics DataFrames without removing any data (zero usage of drop or drop_duplicates),
  and inserts events into local SQLite/MySQL database.
- GET /api/v1/app/check-update: Returns latest app version metadata for In-App Auto-Updater.
- GET /api/v1/app/download: Serves SentinelSwarm.apk directly to mobile client devices.
"""

import os
import sqlite3
import datetime
from typing import List, Union, Optional
import pandas as pd
import mysql.connector
from fastapi import FastAPI, HTTPException, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

app = FastAPI(
    title="Sentinel Swarm Telemetry & Auto-Update Server",
    description="Production telemetry ingestion and self-contained app update server",
    version="2.0.0"
)

# Location of output APK for Auto-Updater
APK_LOCATION = os.path.join(os.path.dirname(__file__), "..", "SentinelSwarm", "app", "build", "outputs", "apk", "debug", "app-debug.apk")


class TelemetryItem(BaseModel):
    id: Optional[Union[int, str]] = None
    caller_id: str
    transcript: Optional[str] = None
    text_body: Optional[str] = None
    risk_score: Union[int, float, str]
    duration: Optional[Union[int, float, str]] = 0
    timestamp: Optional[str] = None


def get_db_connection():
    """Connects to local MySQL database sentinel_db or local SQLite fallback."""
    mysql_config = {
        "host": "localhost",
        "user": "root",
        "password": "",
        "database": "sentinel_db"
    }
    try:
        conn = mysql.connector.connect(**mysql_config)
        return conn, "mysql"
    except Exception:
        sqlite_path = os.path.join(os.path.dirname(__file__), "threat_logs.db")
        conn = sqlite3.connect(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS threat_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                risk_score INT NOT NULL,
                duration INT DEFAULT 0,
                flagged_keyword TEXT,
                caller_id TEXT
            )
        """)
        conn.commit()
        return conn, "sqlite"


def analyze_telemetry_dataframe(raw_items: List[dict]) -> pd.DataFrame:
    """
    Pandas analytics function: parses incoming telemetry logs for dashboard reporting.
    STRICT CONSTRAINT: Zero usage of drop or drop_duplicates functions under any circumstances.
    Every synced event is preserved intact.
    """
    if not raw_items:
        return pd.DataFrame(columns=["id", "caller_id", "flagged_keyword", "risk_score", "duration", "timestamp"])

    df = pd.DataFrame(raw_records_to_clean_dicts(raw_items))
    
    # Validate and explicitly cast risk_score, duration, and id as integer data types
    df["risk_score"] = df["risk_score"].apply(lambda x: int(float(x)))
    df["duration"] = df["duration"].apply(lambda x: int(float(x)) if pd.notna(x) else 0)
    if "id" in df.columns:
        df["id"] = df["id"].apply(lambda x: int(x) if pd.notna(x) and str(x).isdigit() else 0)
        
    print("\n--> [Pandas Telemetry Analytics] DataFrame parsed cleanly (all events preserved):")
    print(df[["caller_id", "risk_score", "duration", "flagged_keyword", "timestamp"]])
    return df


def raw_records_to_clean_dicts(items: List[dict]) -> List[dict]:
    cleaned = []
    now_str = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    for idx, item in enumerate(items):
        item_id = item.get("id")
        if item_id is None or not str(item_id).isdigit():
            item_id = idx + 1
        else:
            item_id = int(item_id)
            
        risk = int(float(item.get("risk_score", 0)))
        dur = int(float(item.get("duration", 0)))
        caller = str(item.get("caller_id", "UNKNOWN"))
        text = str(item.get("transcript") or item.get("text_body") or "")
        ts = str(item.get("timestamp") or now_str)

        cleaned.append({
            "id": item_id,
            "caller_id": caller,
            "flagged_keyword": text,
            "risk_score": risk,
            "duration": dur,
            "timestamp": ts
        })
    return cleaned


@app.get("/")
def root():
    return {"status": "online", "system": "Sentinel Swarm Production Telemetry & Auto-Update Server v2.0"}


@app.get("/api/v1/app/check-update")
def check_app_update():
    """Returns latest app version information for in-app auto-update."""
    return {
        "version_code": 2,
        "version_name": "2.0.0",
        "update_available": True,
        "release_notes": "Added In-App Direct Auto-Updater, Live Call Activity Logs, and One-Click Safe Link Inspector Launcher.",
        "download_url": "http://10.0.2.2:8000/api/v1/app/download"
    }


@app.get("/api/v1/app/download")
def download_apk():
    """Serves the compiled SentinelSwarm.apk directly to Android client devices."""
    abs_apk = os.path.abspath(APK_LOCATION)
    if not os.path.exists(abs_apk):
        # Check fallback Desktop location
        desktop_apk = os.path.expanduser(r"~\Desktop\SentinelSwarm.apk")
        if os.path.exists(desktop_apk):
            return FileResponse(desktop_apk, media_type="application/vnd.android.package-archive", filename="SentinelSwarm.apk")
        raise HTTPException(status_code=404, detail=f"APK file not found at {abs_apk}")
    
    return FileResponse(abs_apk, media_type="application/vnd.android.package-archive", filename="SentinelSwarm.apk")


@app.post("/api/v1/telemetry", status_code=status.HTTP_200_OK)
def receive_telemetry(payload: Union[TelemetryItem, List[TelemetryItem]]):
    """
    POST /api/v1/telemetry endpoint:
    Ingests threat logs from Android client, validates/casts risk_score and duration as int,
    runs Pandas analytics (with zero data removal), and persists events into threat_logs table.
    """
    if isinstance(payload, TelemetryItem):
        items = [payload.model_dump()]
    else:
        items = [item.model_dump() for item in payload]

    if not items:
        return {"status": "success", "processed": 0, "message": "No telemetry payload supplied."}

    # 1. Parse into Pandas analytics dataframe with strict data retention
    df_analytics = analyze_telemetry_dataframe(items)

    # 2. Connect to database and insert data with explicit integer risk_score and duration
    conn, db_type = get_db_connection()
    inserted_count = 0
    try:
        cursor = conn.cursor()
        for _, row in df_analytics.iterrows():
            cid = str(row["caller_id"])
            kw = str(row["flagged_keyword"])
            risk_int = int(row["risk_score"])
            dur_int = int(row["duration"])
            ts = str(row["timestamp"])

            if db_type == "mysql":
                cursor.execute("""
                    INSERT INTO threat_logs (timestamp, risk_score, duration, flagged_keyword, caller_id)
                    VALUES (%s, %s, %s, %s, %s)
                """, (ts, risk_int, dur_int, kw, cid))
            else:
                cursor.execute("""
                    INSERT INTO threat_logs (timestamp, risk_score, duration, flagged_keyword, caller_id)
                    VALUES (?, ?, ?, ?, ?)
                """, (ts, risk_int, dur_int, kw, cid))
            inserted_count += 1

        conn.commit()
        print(f"--> [DB Ingestion] Persisted {inserted_count} telemetry threat event(s).")
    except Exception as err:
        print(f"--> [DB Ingestion Error] {err}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database insertion failed: {err}"
        )
    finally:
        conn.close()

    return {
        "status": "success",
        "processed": inserted_count,
        "message": f"Successfully processed and logged {inserted_count} telemetry threat event(s)."
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
