"""
Sentinel Swarm - Remote FastAPI Ingestion Backend (api_server.py)

Endpoints:
- GET  /: Service health & active database backend status.
- GET  /health: Structured readiness probe.
- POST /api/sync_threats: Receives synchronized threat log payloads from edge devices,
  preserves all records cleanly in Pandas DataFrames (no drop or drop_duplicates usage),
  and persists events into the threat_logs database (MySQL when configured, otherwise SQLite).
"""

import os
import sqlite3
import logging
from typing import List, Optional, Tuple, Any

import pandas as pd
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

try:
    import mysql.connector
except ImportError:
    mysql = None  # type: ignore[assignment]

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("sentinel_swarm.api")

DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]


def _get_allowed_origins() -> List[str]:
    """Reads CORS origins from SENTINEL_CORS_ORIGINS (comma-separated) with safe localhost defaults."""
    raw = os.getenv("SENTINEL_CORS_ORIGINS", "").strip()
    if not raw:
        return DEFAULT_ALLOWED_ORIGINS
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or DEFAULT_ALLOWED_ORIGINS


app = FastAPI(
    title="Sentinel Swarm Ingestion API",
    description="Remote threat log telemetry synchronization endpoint for Sentinel Swarm",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class ThreatLogPayload(BaseModel):
    id: Optional[int] = None
    timestamp: str
    risk_score: int = Field(..., ge=0, le=100)
    flagged_keyword: str
    caller_id: str


def _sqlite_connect() -> Tuple[sqlite3.Connection, str]:
    """Initializes and returns a local SQLite connection."""
    sqlite_path = os.getenv(
        "SENTINEL_SQLITE_PATH",
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "threat_logs.db"),
    )
    conn = sqlite3.connect(sqlite_path, timeout=10.0)
    cursor = conn.cursor()
    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS threat_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                risk_score INT NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
                flagged_keyword TEXT,
                caller_id TEXT
            )
        """)
        conn.commit()
    except Exception:
        conn.close()
        raise
    finally:
        cursor.close()
    return conn, "sqlite"


def get_db_connection() -> Tuple[Any, str]:
    """
    Returns an active MySQL connection when explicitly configured via environment variables
    (SENTINEL_MYSQL_HOST / SENTINEL_MYSQL_USER / SENTINEL_MYSQL_DB) and available;
    otherwise cleanly falls back to local SQLite without attempting failing default logins.
    """
    mysql_host = os.getenv("SENTINEL_MYSQL_HOST")
    mysql_user = os.getenv("SENTINEL_MYSQL_USER")
    mysql_db = os.getenv("SENTINEL_MYSQL_DB")

    if mysql_host and mysql_user and mysql_db and mysql is not None:
        mysql_config = {
            "host": mysql_host,
            "user": mysql_user,
            "password": os.getenv("SENTINEL_MYSQL_PASSWORD", ""),
            "database": mysql_db,
            "connection_timeout": int(os.getenv("SENTINEL_MYSQL_TIMEOUT", "5")),
        }
        try:
            conn = mysql.connector.connect(**mysql_config)
            return conn, "mysql"
        except Exception as err:
            logger.warning("MySQL connection unavailable (%s); falling back to SQLite.", err)

    return _sqlite_connect()


@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "Sentinel Swarm Remote Ingestion API",
        "version": app.version,
    }


@app.get("/health")
def health_check():
    conn = None
    try:
        conn, db_type = get_db_connection()
        return {"status": "healthy", "database": db_type}
    except Exception as err:
        logger.exception("Health check failed: %s", err)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database backend unavailable.",
        ) from err
    finally:
        if conn is not None:
            conn.close()


@app.post("/api/sync_threats", status_code=status.HTTP_200_OK)
def sync_threats(threats: List[ThreatLogPayload]):
    """
    POST /api/sync_threats endpoint:
    Receives JSON payload of synchronized threat logs, parses them into a Pandas DataFrame
    without removing any rows (no drop or drop_duplicates functions), and inserts records into DB.
    """
    if not threats:
        return {"status": "success", "synced_count": 0, "message": "No threat records provided."}

    try:
        raw_records = [t.model_dump() for t in threats]
        # ALL SYNCED EVENTS PRESERVED INTACT (Zero data deletion policy)
        df_synced = pd.DataFrame(raw_records)
        df_synced["risk_score"] = df_synced["risk_score"].astype(int)
    except (ValueError, TypeError) as err:
        logger.warning("Invalid threat payload received: %s", err)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid threat payload format: {err}",
        ) from err

    logger.info("Received %d threat event(s) from remote device.", len(df_synced))

    conn = None
    cursor = None
    inserted_count = 0
    try:
        conn, db_type = get_db_connection()
        cursor = conn.cursor()
        query = (
            """
            INSERT INTO threat_logs (timestamp, risk_score, flagged_keyword, caller_id)
            VALUES (%s, %s, %s, %s)
            """
            if db_type == "mysql"
            else """
            INSERT INTO threat_logs (timestamp, risk_score, flagged_keyword, caller_id)
            VALUES (?, ?, ?, ?)
            """
        )

        for _, row in df_synced.iterrows():
            ts = str(row["timestamp"])
            risk = int(row["risk_score"])
            kw = str(row["flagged_keyword"])
            cid = str(row["caller_id"])
            cursor.execute(query, (ts, risk, kw, cid))
            inserted_count += 1

        conn.commit()
        logger.info("Stored %d threat log(s) in %s database.", inserted_count, db_type)
    except HTTPException:
        raise
    except Exception as err:
        if conn is not None:
            try:
                conn.rollback()
            except Exception:
                pass
        logger.exception("Database insertion failed: %s", err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database insertion failed.",
        ) from err
    finally:
        if cursor is not None:
            try:
                cursor.close()
            except Exception:
                pass
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass

    return {
        "status": "success",
        "synced_count": inserted_count,
        "database": db_type,
        "message": f"Successfully ingested and preserved {inserted_count} threat log events.",
    }


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("SENTINEL_HOST", "127.0.0.1")
    port = int(os.getenv("SENTINEL_PORT", "8000"))
    uvicorn.run(app, host=host, port=port)
