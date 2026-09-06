"""
Sentinel Swarm - Remote FastAPI Ingestion Backend (api_server.py)

Endpoints:
- POST /api/sync_threats: Receives synchronized threat log payloads from Android devices,
  preserves all records cleanly in Pandas DataFrames (no drop or drop_duplicates usage),
  and persists events into the threat_logs database.
"""

import os
import sqlite3
import datetime
from typing import List, Optional
import pandas as pd
import mysql.connector
from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel

app = FastAPI(
    title="Sentinel Swarm Ingestion API",
    description="Remote threat log telemetry synchronization endpoint for Sentinel Swarm",
    version="1.0.0"
)


class ThreatLogPayload(BaseModel):
    id: Optional[int] = None
    timestamp: str
    risk_score: int
    flagged_keyword: str
    caller_id: str


def get_db_connection():
    """Returns local MySQL or SQLite database connection."""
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
                flagged_keyword TEXT,
                caller_id TEXT
            )
        """)
        conn.commit()
        return conn, "sqlite"


@app.get("/")
def read_root():
    return {"status": "online", "service": "Sentinel Swarm Remote Ingestion API"}


@app.post("/api/sync_threats", status_code=status.HTTP_200_OK)
def sync_threats(threats: List[ThreatLogPayload]):
    """
    POST /api/sync_threats endpoint:
    Receives JSON payload of synchronized threat logs, parses them into a Pandas DataFrame
    without removing any rows (no drop or drop_duplicates functions), and inserts records into DB.
    """
    if not threats:
        return {"status": "success", "synced_count": 0, "message": "No threat records provided."}

    # 1. Convert payload list to raw dictionary records
    raw_records = [t.model_dump() for t in threats]
    
    # 2. Parse incoming threat telemetry cleanly into a Pandas DataFrame
    # ALL SYNCED EVENTS PRESERVED INTACT (Zero data deletion policy)
    df_synced = pd.DataFrame(raw_records)
    
    # Process risk_score as integer
    df_synced["risk_score"] = df_synced["risk_score"].astype(int)
    
    print(f"\n--> [FastAPI Ingestion] Received {len(df_synced)} threat event(s) from remote device:")
    print(df_synced[["timestamp", "risk_score", "flagged_keyword", "caller_id"]])

    # 3. Persist incoming threat logs to database
    conn, db_type = get_db_connection()
    inserted_count = 0
    try:
        cursor = conn.cursor()
        for _, row in df_synced.iterrows():
            ts = str(row["timestamp"])
            risk = int(row["risk_score"])
            kw = str(row["flagged_keyword"])
            cid = str(row["caller_id"])

            if db_type == "mysql":
                cursor.execute("""
                    INSERT INTO threat_logs (timestamp, risk_score, flagged_keyword, caller_id)
                    VALUES (%s, %s, %s, %s)
                """, (ts, risk, kw, cid))
            else:
                cursor.execute("""
                    INSERT INTO threat_logs (timestamp, risk_score, flagged_keyword, caller_id)
                    VALUES (?, ?, ?, ?)
                """, (ts, risk, kw, cid))
            inserted_count += 1
            
        conn.commit()
        print(f"--> [FastAPI Database] Successfully stored {inserted_count} threat logs in database.")
    except Exception as err:
        print(f"--> [FastAPI Database Error] {err}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database insertion failed: {err}"
        )
    finally:
        conn.close()

    return {
        "status": "success",
        "synced_count": inserted_count,
        "message": f"Successfully ingested and preserved {inserted_count} threat log events."
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
