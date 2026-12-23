import os
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from graph.workflow import run_investigation
from schema import AlertRequest, InvestigationEvent, InvestigationReport
from storage import storage

app = FastAPI(title="Agentic SOC Investigation API", version="0.1.0")

origins_raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allow_origins = [o.strip() for o in origins_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ApprovalRequest(BaseModel):
    approved: bool
    reviewer: Optional[str] = None
    notes: Optional[str] = None


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/investigations", response_model=List[InvestigationReport])
def list_investigations():
    return storage.list_investigations()


@app.get("/investigations/{investigation_id}", response_model=InvestigationReport)
def get_investigation(investigation_id: str):
    report = storage.get_investigation(investigation_id)
    if not report:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return report


@app.get("/investigations/{investigation_id}/events", response_model=List[InvestigationEvent])
def get_investigation_events(investigation_id: str):
    events = storage.get_events(investigation_id)
    if events is None:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return events


@app.post("/investigations", response_model=InvestigationReport)
def start_investigation(alert: AlertRequest):
    report, events = run_investigation(alert)
    storage.save_investigation(report, events)
    return report


@app.post("/investigations/{investigation_id}/approval")
def approve_investigation(investigation_id: str, req: ApprovalRequest):
    report = storage.get_investigation(investigation_id)
    if not report:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return {
        "investigation_id": investigation_id,
        "approved": req.approved,
        "reviewer": req.reviewer,
        "notes": req.notes,
    }