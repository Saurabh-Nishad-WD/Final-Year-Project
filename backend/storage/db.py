import json
from pathlib import Path
import sqlite3
from typing import List, Optional

from schema import InvestigationEvent, InvestigationReport

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "soc_investigations.db"


class InvestigationStorage:
    def __init__(self, db_path: Path = DEFAULT_DB_PATH) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS investigations (
                    investigation_id TEXT PRIMARY KEY,
                    alert_id TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    report_json TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS investigation_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    investigation_id TEXT NOT NULL,
                    seq INTEGER NOT NULL,
                    stage TEXT NOT NULL,
                    event_json TEXT NOT NULL,
                    FOREIGN KEY (investigation_id)
                        REFERENCES investigations(investigation_id)
                        ON DELETE CASCADE
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_events_investigation_id
                ON investigation_events(investigation_id, seq)
                """
            )

    def save_investigation(
        self,
        report: InvestigationReport,
        events: List[InvestigationEvent],
    ) -> None:
        report_json = report.model_dump_json()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO investigations (
                    investigation_id, alert_id, severity, created_at, report_json
                )
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(investigation_id) DO UPDATE SET
                    alert_id = excluded.alert_id,
                    severity = excluded.severity,
                    created_at = excluded.created_at,
                    report_json = excluded.report_json
                """,
                (
                    report.investigation_id,
                    report.alert_id,
                    report.severity,
                    report.created_at.isoformat(),
                    report_json,
                ),
            )
            conn.execute(
                "DELETE FROM investigation_events WHERE investigation_id = ?",
                (report.investigation_id,),
            )
            for seq, ev in enumerate(events):
                conn.execute(
                    """
                    INSERT INTO investigation_events (
                        investigation_id, seq, stage, event_json
                    )
                    VALUES (?, ?, ?, ?)
                    """,
                    (
                        report.investigation_id,
                        seq,
                        ev.stage,
                        ev.model_dump_json(),
                    ),
                )

    def get_investigation(self, investigation_id: str) -> Optional[InvestigationReport]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT report_json FROM investigations WHERE investigation_id = ?",
                (investigation_id,),
            ).fetchone()
        if not row:
            return None
        return InvestigationReport.model_validate_json(row["report_json"])

    def list_investigations(self) -> List[InvestigationReport]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT report_json FROM investigations ORDER BY created_at DESC"
            ).fetchall()
        return [
            InvestigationReport.model_validate_json(row["report_json"])
            for row in rows
        ]

    def get_events(self, investigation_id: str) -> Optional[List[InvestigationEvent]]:
        with self._connect() as conn:
            exists = conn.execute(
                "SELECT 1 FROM investigations WHERE investigation_id = ?",
                (investigation_id,),
            ).fetchone()
            if not exists:
                return None
            rows = conn.execute(
                """
                SELECT event_json
                FROM investigation_events
                WHERE investigation_id = ?
                ORDER BY seq ASC
                """,
                (investigation_id,),
            ).fetchall()
        return [
            InvestigationEvent.model_validate_json(row["event_json"])
            for row in rows
        ]


storage = InvestigationStorage()