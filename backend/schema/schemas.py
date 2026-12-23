from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

SeverityLevel = Literal["Low", "Medium", "High", "Critical"]
StageName = Literal[
    "alert",
    "investigation",
    "evidence_collection",
    "threat_assessment",
    "recommendation",
]


class AlertRequest(BaseModel):
    alert_id: str
    source_ip: Optional[str] = None
    username: Optional[str] = None
    hostname: Optional[str] = None
    description: str = ""


class ToolCallRecord(BaseModel):
    tool_call_id: str
    tool_name: str
    status: str = "ok"
    summary: str = ""


class EvidenceItem(BaseModel):
    tool_call_id: str
    tool_name: str
    summary: str
    indicators: List[str] = Field(default_factory=list)


class InvestigationEvent(BaseModel):
    investigation_id: str
    stage: StageName
    message: str
    timestamp: datetime
    payload: Dict[str, Any] = Field(default_factory=dict)


class ThreatAssessment(BaseModel):
    attack_type: str
    severity: SeverityLevel
    confidence: float = Field(ge=0.0, le=1.0)
    is_false_positive_likely: bool = False
    reasoning: str


class InvestigationReport(BaseModel):
    investigation_id: str
    alert_id: str
    created_at: datetime
    incident_summary: str
    attack_type: str
    severity: SeverityLevel
    confidence: float = Field(ge=0.0, le=1.0)
    evidence: List[EvidenceItem] = Field(default_factory=list)
    tool_calls: List[ToolCallRecord] = Field(default_factory=list)
    reasoning: str
    recommended_response: List[str] = Field(default_factory=list)
    requires_human_approval: bool = True