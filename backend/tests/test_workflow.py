from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest

# Ensure backend/ is on sys.path when running pytest from project root or backend/
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config.config import settings
from graph.llm_advisor import assess_with_llm_and_fallback
from graph.workflow import run_investigation
from main import app
from schema import AlertRequest
from storage.db import InvestigationStorage


EXPECTED_STAGES = [
    "alert",
    "investigation",
    "evidence_collection",
    "threat_assessment",
    "recommendation",
]


def test_alt1_pipeline_and_indicator_scoping():
    """ALT-1 should emit all 5 stages and only attach matched entities to evidence."""
    alert = AlertRequest(
        alert_id="ALT-1",
        source_ip="185.220.101.4",
        username="alice",
        hostname="vpn-gw-01",
        description="Repeated failed VPN logins followed by success",
    )

    report, events = run_investigation(alert)

    assert report.alert_id == "ALT-1"
    assert report.severity == "Critical"
    assert report.requires_human_approval is True
    assert [ev.stage for ev in events] == EXPECTED_STAGES
    assert len(report.tool_calls) == 5

    prior_ev = next(
        item for item in report.evidence if item.tool_name == "check_previous_events"
    )
    # In fixtures, only 185.220.101.4 matched INC-104 (not 'alice')
    assert prior_ev.indicators == ["185.220.101.4"]


def test_llm_advisor_fallback_without_api_key(monkeypatch: pytest.MonkeyPatch):
    """When GEMINI_API_KEY is empty, advisor should fall back cleanly to rules."""
    monkeypatch.setattr(settings, "gemini_api_key", "")

    alert = AlertRequest(
        alert_id="ALT-FALLBACK",
        source_ip="185.220.101.4",
        username="alice",
        hostname="vpn-gw-01",
        description="Brute-force test without API key",
    )
    raw_findings = {
        "ip_stats": {"failed_attempts": 4, "successful_logins": 1},
        "threat_intel": {"malicious": True, "tag": "tor-exit"},
        "prior_events": [{"event_id": "INC-104", "entity": "185.220.101.4"}],
    }

    assessment, actions, mode = assess_with_llm_and_fallback(
        alert=alert,
        raw_findings=raw_findings,
        tool_calls=[],
    )

    assert mode == "fallback"
    assert assessment.severity == "Critical"
    assert "[Fallback Rules]" in assessment.reasoning
    assert len(actions) > 0


def test_sqlite_storage_round_trip(tmp_path: Path):
    """InvestigationReport and its 5-stage events should persist and reload accurately."""
    db_file = tmp_path / "test_soc.db"
    store = InvestigationStorage(db_path=db_file)

    alert = AlertRequest(
        alert_id="ALT-DB-1",
        source_ip="203.0.113.19",
        username="unknown_user",
        hostname="sso-gw-01",
        description="Low-signal login check",
    )
    report, events = run_investigation(alert)

    store.save_investigation(report, events)

    loaded_report = store.get_investigation(report.investigation_id)
    loaded_events = store.get_events(report.investigation_id)

    assert loaded_report is not None
    assert loaded_report.investigation_id == report.investigation_id
    assert loaded_report.alert_id == "ALT-DB-1"
    assert loaded_events is not None
    assert [ev.stage for ev in loaded_events] == EXPECTED_STAGES
    assert store.get_investigation("non-existent-id") is None
    assert store.get_events("non-existent-id") is None


def test_api_endpoints_and_404():
    """FastAPI endpoints should create/fetch investigations and return 404 for unknown IDs."""
    client = TestClient(app)

    create_resp = client.post(
        "/investigations",
        json={
            "alert_id": "ALT-API-1",
            "source_ip": "185.220.101.4",
            "username": "alice",
            "hostname": "vpn-gw-01",
            "description": "API smoke test",
        },
    )
    assert create_resp.status_code == 200
    body = create_resp.json()
    inv_id = body["investigation_id"]

    get_resp = client.get(f"/investigations/{inv_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["investigation_id"] == inv_id

    events_resp = client.get(f"/investigations/{inv_id}/events")
    assert events_resp.status_code == 200
    assert [e["stage"] for e in events_resp.json()] == EXPECTED_STAGES

    assert client.get("/investigations/does-not-exist").status_code == 404
    assert client.get("/investigations/does-not-exist/events").status_code == 404