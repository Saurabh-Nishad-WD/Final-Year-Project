from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple, TypedDict
from uuid import uuid4

from langgraph.graph import END, START, StateGraph

from data import load_auth_logs, load_prior_events, load_threat_intel
from graph.llm_advisor import assess_with_llm_and_fallback
from schema import (
    AlertRequest,
    EvidenceItem,
    InvestigationEvent,
    InvestigationReport,
    ToolCallRecord,
)


class InvestigationState(TypedDict, total=False):
    investigation_id: str
    created_at: datetime
    alert: AlertRequest
    plan: List[str]
    raw_findings: Dict[str, Any]
    tool_calls: List[ToolCallRecord]
    evidence: List[EvidenceItem]
    assessment: Any
    recommended_response: List[str]
    analysis_mode: str
    events: List[InvestigationEvent]
    report: InvestigationReport


def _emit(
    state: InvestigationState,
    stage: str,
    message: str,
    payload: Optional[Dict[str, Any]] = None,
) -> None:
    events = list(state.get("events") or [])
    events.append(
        InvestigationEvent(
            investigation_id=state["investigation_id"],
            stage=stage,  # type: ignore[arg-type]
            message=message,
            timestamp=datetime.now(timezone.utc),
            payload=payload or {},
        )
    )
    state["events"] = events


def alert_node(state: InvestigationState) -> InvestigationState:
    alert = state["alert"]
    _emit(
        state,
        "alert",
        f"Received alert {alert.alert_id} (ip={alert.source_ip}, user={alert.username}, host={alert.hostname})",
        {"alert_id": alert.alert_id},
    )
    return state


def investigation_node(state: InvestigationState) -> InvestigationState:
    plan = [
        "search_logs",
        "get_ip_activity",
        "get_user_activity",
        "check_previous_events",
        "lookup_threat_intel",
    ]
    state["plan"] = plan
    _emit(
        state,
        "investigation",
        f"Planned {len(plan)} investigation tool calls",
        {"plan": plan},
    )
    return state


def evidence_collection_node(state: InvestigationState) -> InvestigationState:
    alert = state["alert"]
    auth_logs = load_auth_logs()
    prior_events_all = load_prior_events()
    threat_intel_all = load_threat_intel()

    tool_calls: List[ToolCallRecord] = []
    evidence: List[EvidenceItem] = []

    # 1. search_logs
    tc_logs = f"tc_{uuid4().hex[:8]}"
    matched_logs = [
        row
        for row in auth_logs
        if (alert.source_ip and row.get("ip") == alert.source_ip)
        or (alert.username and row.get("user") == alert.username)
    ]
    tool_calls.append(
        ToolCallRecord(
            tool_call_id=tc_logs,
            tool_name="search_logs",
            status="ok",
            summary=f"Matched {len(matched_logs)} auth log entries",
        )
    )
    log_indicators = [v for v in (alert.source_ip, alert.username) if v]
    evidence.append(
        EvidenceItem(
            tool_call_id=tc_logs,
            tool_name="search_logs",
            summary=f"Found {len(matched_logs)} matching authentication events",
            indicators=log_indicators,
        )
    )

    # 2. get_ip_activity
    tc_ip = f"tc_{uuid4().hex[:8]}"
    ip_rows = [r for r in auth_logs if alert.source_ip and r.get("ip") == alert.source_ip]
    failed_attempts = sum(1 for r in ip_rows if r.get("status") == "FAIL")
    successful_logins = sum(1 for r in ip_rows if r.get("status") == "SUCCESS")
    ip_stats = {
        "ip": alert.source_ip,
        "total_events": len(ip_rows),
        "failed_attempts": failed_attempts,
        "successful_logins": successful_logins,
    }
    tool_calls.append(
        ToolCallRecord(
            tool_call_id=tc_ip,
            tool_name="get_ip_activity",
            status="ok",
            summary=f"IP {alert.source_ip}: {failed_attempts} fails, {successful_logins} successes",
        )
    )
    evidence.append(
        EvidenceItem(
            tool_call_id=tc_ip,
            tool_name="get_ip_activity",
            summary=f"{failed_attempts} failed and {successful_logins} successful logins",
            indicators=[alert.source_ip] if alert.source_ip else [],
        )
    )

    # 3. get_user_activity
    tc_user = f"tc_{uuid4().hex[:8]}"
    user_rows = [r for r in auth_logs if alert.username and r.get("user") == alert.username]
    hosts = sorted({str(r.get("host")) for r in user_rows if r.get("host")})
    tool_calls.append(
        ToolCallRecord(
            tool_call_id=tc_user,
            tool_name="get_user_activity",
            status="ok",
            summary=f"User {alert.username}: {len(user_rows)} events across {hosts}",
        )
    )
    evidence.append(
        EvidenceItem(
            tool_call_id=tc_user,
            tool_name="get_user_activity",
            summary=f"Observed {len(user_rows)} events on hosts: {', '.join(hosts) or 'none'}",
            indicators=[alert.username] if alert.username else [],
        )
    )

    # 4. check_previous_events (scoped strictly to matched entities)
    tc_prior = f"tc_{uuid4().hex[:8]}"
    matched_prior: List[Dict[str, Any]] = []
    matched_entities: List[str] = []
    for item in prior_events_all:
        entity = str(item.get("entity", ""))
        if entity and entity in {alert.source_ip, alert.username}:
            matched_prior.append(item)
            if entity not in matched_entities:
                matched_entities.append(entity)
    tool_calls.append(
        ToolCallRecord(
            tool_call_id=tc_prior,
            tool_name="check_previous_events",
            status="ok",
            summary=f"Found {len(matched_prior)} prior incidents",
        )
    )
    evidence.append(
        EvidenceItem(
            tool_call_id=tc_prior,
            tool_name="check_previous_events",
            summary=f"Matched {len(matched_prior)} prior incidents",
            indicators=matched_entities,
        )
    )

    # 5. lookup_threat_intel
    tc_ti = f"tc_{uuid4().hex[:8]}"
    ti = threat_intel_all.get(alert.source_ip or "", {}) if alert.source_ip else {}
    tool_calls.append(
        ToolCallRecord(
            tool_call_id=tc_ti,
            tool_name="lookup_threat_intel",
            status="ok",
            summary=f"malicious={bool(ti.get('malicious'))} ({ti.get('tag', 'clean')})",
        )
    )
    evidence.append(
        EvidenceItem(
            tool_call_id=tc_ti,
            tool_name="lookup_threat_intel",
            summary=f"Threat intel for {alert.source_ip}: {ti.get('tag', 'no match')}",
            indicators=[alert.source_ip] if (alert.source_ip and ti) else [],
        )
    )

    state["raw_findings"] = {
        "matched_logs": matched_logs,
        "ip_stats": ip_stats,
        "user_hosts": hosts,
        "prior_events": matched_prior,
        "threat_intel": ti,
    }
    state["tool_calls"] = tool_calls
    state["evidence"] = evidence

    _emit(
        state,
        "evidence_collection",
        f"Collected evidence from {len(tool_calls)} security tools",
        {"tool_call_count": len(tool_calls)},
    )
    return state


def threat_assessment_node(state: InvestigationState) -> InvestigationState:
    assessment, actions, mode = assess_with_llm_and_fallback(
        alert=state["alert"],
        raw_findings=state.get("raw_findings") or {},
        tool_calls=state.get("tool_calls") or [],
    )
    state["assessment"] = assessment
    state["recommended_response"] = actions
    state["analysis_mode"] = mode
    _emit(
        state,
        "threat_assessment",
        f"Assessed severity={assessment.severity} ({assessment.attack_type}) via {mode}",
        {"mode": mode, "confidence": assessment.confidence},
    )
    return state


def recommendation_node(state: InvestigationState) -> InvestigationState:
    alert = state["alert"]
    assessment = state["assessment"]
    actions = state.get("recommended_response") or [
        "Review authentication logs and escalate to Tier-2 SOC"
    ]
    requires_approval = assessment.severity in {"High", "Critical"}

    summary = (
        f"Investigation for alert {alert.alert_id} ({alert.username or 'unknown'} "
        f"from {alert.source_ip or 'unknown'}) classified as {assessment.severity} "
        f"[{assessment.attack_type}]."
    )

    report = InvestigationReport(
        investigation_id=state["investigation_id"],
        alert_id=alert.alert_id,
        created_at=state["created_at"],
        incident_summary=summary,
        attack_type=assessment.attack_type,
        severity=assessment.severity,
        confidence=assessment.confidence,
        evidence=state.get("evidence") or [],
        tool_calls=state.get("tool_calls") or [],
        reasoning=assessment.reasoning,
        recommended_response=actions,
        requires_human_approval=requires_approval,
    )
    state["report"] = report

    _emit(
        state,
        "recommendation",
        f"Generated report with {len(actions)} recommended actions",
        {"requires_human_approval": requires_approval},
    )
    return state


def build_investigation_graph():
    builder = StateGraph(InvestigationState)
    builder.add_node("alert", alert_node)
    builder.add_node("investigation", investigation_node)
    builder.add_node("evidence_collection", evidence_collection_node)
    builder.add_node("threat_assessment", threat_assessment_node)
    builder.add_node("recommendation", recommendation_node)

    builder.add_edge(START, "alert")
    builder.add_edge("alert", "investigation")
    builder.add_edge("investigation", "evidence_collection")
    builder.add_edge("evidence_collection", "threat_assessment")
    builder.add_edge("threat_assessment", "recommendation")
    builder.add_edge("recommendation", END)

    return builder.compile()


investigation_graph = build_investigation_graph()


def run_investigation(
    alert: AlertRequest,
) -> Tuple[InvestigationReport, List[InvestigationEvent]]:
    initial_state: InvestigationState = {
        "investigation_id": f"inv_{uuid4().hex[:12]}",
        "created_at": datetime.now(timezone.utc),
        "alert": alert,
        "events": [],
    }
    final_state = investigation_graph.invoke(initial_state)
    return final_state["report"], final_state["events"]