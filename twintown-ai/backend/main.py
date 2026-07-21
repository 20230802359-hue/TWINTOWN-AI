"""
TwinTown AI — FastAPI backend

Orchestrates the agent pipeline for each citizen report and serves the
municipality dashboard's aggregate stats.
"""

import os
import uuid
from datetime import datetime
from typing import Optional

from fastapi import FastAPI, UploadFile, File, Form, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import init_db, get_db, Report
from ai_agents import (
    VisionAgent,
    PredictionAgent,
    ResourceAgent,
    EmergencyAgent,
    zone_for,
)

app = FastAPI(title="TwinTown AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

vision_agent = VisionAgent()
prediction_agent = PredictionAgent()
resource_agent = ResourceAgent()
emergency_agent = EmergencyAgent()


@app.on_event("startup")
def on_startup():
    init_db()


def make_ticket_code() -> str:
    return "TT-" + uuid.uuid4().hex[:6].upper()


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "twintown-ai-backend"}


@app.post("/api/reports")
async def create_report(
    description: str = Form(""),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    image_bytes = None
    image_path = ""
    if image is not None:
        image_bytes = await image.read()
        ext = os.path.splitext(image.filename or "")[1] or ".jpg"
        filename = f"{uuid.uuid4().hex}{ext}"
        full_path = os.path.join(UPLOAD_DIR, filename)
        with open(full_path, "wb") as f:
            f.write(image_bytes)
        image_path = f"/uploads/{filename}"

    zone = zone_for(latitude, longitude)

    # --- Agent pipeline, in order ---
    vision = vision_agent.classify(image_bytes, description)

    zone_prior_count = (
        db.query(func.count(Report.id))
        .filter(Report.zone == zone, Report.category == vision.category)
        .scalar()
        or 0
    )
    prediction = prediction_agent.run(vision.category, zone_prior_count, vision.confidence)
    resource = resource_agent.run(vision.category, prediction.severity)
    emergency = emergency_agent.run(vision.category, prediction.severity, prediction.recurrence_risk)

    report = Report(
        ticket_code=make_ticket_code(),
        description=description,
        image_path=image_path,
        latitude=latitude,
        longitude=longitude,
        zone=zone,
        category=vision.category,
        vision_confidence=vision.confidence,
        vision_signal=vision.signal,
        severity=prediction.severity,
        recurrence_risk=prediction.recurrence_risk,
        zone_report_count=prediction.zone_report_count,
        assigned_crew=resource.assigned_crew,
        eta_hours=resource.eta_hours,
        is_emergency=1 if emergency.is_emergency else 0,
        emergency_note=emergency.note,
        status="open",
        created_at=datetime.utcnow(),
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return {
        "ticket_code": report.ticket_code,
        "vision": {
            "category": vision.category,
            "confidence": vision.confidence,
            "signal": vision.signal,
        },
        "prediction": {
            "severity": prediction.severity,
            "recurrence_risk": prediction.recurrence_risk,
            "zone_report_count": prediction.zone_report_count,
        },
        "resource": {
            "assigned_crew": resource.assigned_crew,
            "eta_hours": resource.eta_hours,
        },
        "emergency": {
            "is_emergency": emergency.is_emergency,
            "note": emergency.note,
        },
        "report_id": report.id,
    }


@app.get("/api/reports")
def list_reports(limit: int = 200, db: Session = Depends(get_db)):
    reports = (
        db.query(Report).order_by(Report.created_at.desc()).limit(limit).all()
    )
    return [serialize(r) for r in reports]


@app.get("/api/reports/{report_id}")
def get_report(report_id: int, db: Session = Depends(get_db)):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return serialize(report)


@app.patch("/api/reports/{report_id}/status")
def update_status(report_id: int, status: str = Form(...), db: Session = Depends(get_db)):
    if status not in ("open", "in_progress", "resolved"):
        raise HTTPException(status_code=400, detail="Invalid status")
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    report.status = status
    db.commit()
    return serialize(report)


@app.get("/api/stats")
def stats(db: Session = Depends(get_db)):
    total = db.query(func.count(Report.id)).scalar() or 0
    open_count = db.query(func.count(Report.id)).filter(Report.status == "open").scalar() or 0
    resolved_count = db.query(func.count(Report.id)).filter(Report.status == "resolved").scalar() or 0
    emergency_count = db.query(func.count(Report.id)).filter(Report.is_emergency == 1).scalar() or 0

    by_category = dict(
        db.query(Report.category, func.count(Report.id)).group_by(Report.category).all()
    )
    by_severity = dict(
        db.query(Report.severity, func.count(Report.id)).group_by(Report.severity).all()
    )
    by_crew = dict(
        db.query(Report.assigned_crew, func.count(Report.id)).group_by(Report.assigned_crew).all()
    )

    # Hotspots: zones with 2+ reports, ranked by count then recurrence risk.
    zone_rows = (
        db.query(
            Report.zone,
            Report.category,
            func.count(Report.id).label("count"),
            func.max(Report.recurrence_risk).label("max_risk"),
            func.max(Report.latitude).label("lat"),
            func.max(Report.longitude).label("lon"),
        )
        .filter(Report.zone != "unknown")
        .group_by(Report.zone, Report.category)
        .having(func.count(Report.id) >= 2)
        .order_by(func.count(Report.id).desc())
        .limit(20)
        .all()
    )
    hotspots = [
        {
            "zone": row.zone,
            "category": row.category,
            "count": row.count,
            "recurrence_risk": row.max_risk,
            "latitude": row.lat,
            "longitude": row.lon,
        }
        for row in zone_rows
    ]

    return {
        "total": total,
        "open": open_count,
        "resolved": resolved_count,
        "emergency": emergency_count,
        "by_category": by_category,
        "by_severity": by_severity,
        "by_crew": by_crew,
        "hotspots": hotspots,
    }


def serialize(r: Report):
    return {
        "id": r.id,
        "ticket_code": r.ticket_code,
        "description": r.description,
        "image_path": r.image_path,
        "latitude": r.latitude,
        "longitude": r.longitude,
        "zone": r.zone,
        "category": r.category,
        "vision_confidence": r.vision_confidence,
        "vision_signal": r.vision_signal,
        "severity": r.severity,
        "recurrence_risk": r.recurrence_risk,
        "zone_report_count": r.zone_report_count,
        "assigned_crew": r.assigned_crew,
        "eta_hours": r.eta_hours,
        "is_emergency": bool(r.is_emergency),
        "emergency_note": r.emergency_note,
        "status": r.status,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }
