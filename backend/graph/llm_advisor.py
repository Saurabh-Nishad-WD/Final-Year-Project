import json
from typing import Any, Dict, List, Tuple
from urllib import error, request

from config.config import settings
from schema import AlertRequest, SeverityLevel, ThreatAssessment, ToolCallRecord


def rule_based_assessment(
    alert: AlertRequest,
    raw_findings: Dict[str, Any],
) -> ThreatAssessment:
    ip_stats = raw_findings.get("ip_stats", {})
    ti = raw_findings.get("threat_intel", {})
    prior_events = raw_findings.get("prior_events", [])

    malicious = bool(ti.get("malicious"))
    failed_attempts = int(ip_stats.get("failed_attempts", 0))
    succeeded_after_fail = (
        failed_attempts >= 3 and int(ip_stats.get("successful_logins", 0)) > 0
    )

    severity: SeverityLevel = "Low"
    attack_type = "Anomalous Activity"
    confidence = 0.45

    if malicious and succeeded_after_fail:
        severity = "Critical"
        attack_type = "Compromised Account / Brute Force Success"
        confidence = 0.92
    elif malicious or failed_attempts >= 3:
        severity = "High"
        attack_type = "Credential Stuffing / Brute Force"
        confidence = 0.80
    elif prior_events:
        severity = "Medium"
        attack_type = "Repeat Indicator Activity"
        confidence = 0.65

    reasoning = (
        f"[Fallback Rules] threat_intel_malicious={malicious} ({ti.get('tag', 'unknown')}); "
        f"failed_attempts={failed_attempts}; succeeded_after_fail={succeeded_after_fail}; "
        f"prior_events={len(prior_events)}."
    )

    return ThreatAssessment(
        attack_type=attack_type,
        severity=severity,
        confidence=confidence,
        is_false_positive_likely=not malicious
        and failed_attempts == 0
        and not prior_events,
        reasoning=reasoning,
    )


def _call_gemini_json(prompt: str) -> Dict[str, Any]:
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
    )

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "attack_type": {"type": "STRING"},
                    "severity": {
                        "type": "STRING",
                        "enum": ["Low", "Medium", "High", "Critical"],
                    },
                    "confidence": {"type": "NUMBER"},
                    "is_false_positive_likely": {"type": "BOOLEAN"},
                    "reasoning": {"type": "STRING"},
                    "recommended_response": {
                        "type": "ARRAY",
                        "items": {"type": "STRING"},
                    },
                },
                "required": [
                    "attack_type",
                    "severity",
                    "confidence",
                    "is_false_positive_likely",
                    "reasoning",
                    "recommended_response",
                ],
            },
        },
    }

    req = request.Request(
        url=url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=settings.request_timeout_seconds) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except error.URLError as exc:
        raise RuntimeError(f"LLM request failed: {exc}") from exc

    candidates = data.get("candidates") or []
    parts = (candidates[0].get("content") or {}).get("parts") or [] if candidates else []
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    if not text:
        raise RuntimeError("Empty LLM response")

    return json.loads(text)


def assess_with_llm_and_fallback(
    alert: AlertRequest,
    raw_findings: Dict[str, Any],
    tool_calls: List[ToolCallRecord],
) -> Tuple[ThreatAssessment, List[str], str]:
    fallback_assessment = rule_based_assessment(alert, raw_findings)
    fallback_actions: List[str] = []
    if alert.username:
        fallback_actions.append(
            f"Force MFA re-enrollment and rotate credentials for '{alert.username}'"
        )
        fallback_actions.append(f"Revoke active sessions for '{alert.username}'")
    if alert.source_ip:
        fallback_actions.append(
            f"Queue firewall/WAF block review for IP '{alert.source_ip}' (requires analyst approval)"
        )
    fallback_actions.append("Preserve auth and VPN logs for incident timeline export")

    if settings.llm_provider != "gemini" or not settings.gemini_api_key:
        return fallback_assessment, fallback_actions, "fallback"

    evidence_digest = [
        {
            "tool_call_id": tc.tool_call_id,
            "tool_name": tc.tool_name,
            "status": tc.status,
            "summary": tc.summary,
        }
        for tc in tool_calls
    ]

    prompt = (
        "You are a SOC investigation agent. Analyze the alert and grounded tool outputs.\n"
        "Cite specific tool_call_id values in reasoning. Do not invent facts.\n"
        f"Alert: {alert.model_dump_json()}\n"
        f"Findings: {json.dumps(raw_findings, default=str)}\n"
        f"ToolCalls: {json.dumps(evidence_digest)}\n"
    )

    try:
        parsed = _call_gemini_json(prompt)
        assessment = ThreatAssessment.model_validate(
            {
                "attack_type": parsed["attack_type"],
                "severity": parsed["severity"],
                "confidence": float(parsed["confidence"]),
                "is_false_positive_likely": bool(parsed["is_false_positive_likely"]),
                "reasoning": f"[LLM] {parsed['reasoning']}",
            }
        )
        actions = [
            str(item).strip()
            for item in (parsed.get("recommended_response") or [])
            if str(item).strip()
        ]
        return assessment, actions or fallback_actions, "llm"
    except Exception as exc:
        fallback_assessment.reasoning = (
            f"{fallback_assessment.reasoning} (LLM fallback reason: {exc})"
        )
        return fallback_assessment, fallback_actions, "fallback"