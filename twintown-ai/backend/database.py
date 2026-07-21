"""
TwinTown AI — database layer
SQLite via SQLAlchemy. Swap DATABASE_URL for a Postgres/Firebase connection
string later — nothing else in this file needs to change.
"""

from datetime import datetime

from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, Text
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = "sqlite:///./twintown.db"

engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    ticket_code = Column(String, unique=True, index=True)

    # Citizen input
    description = Column(Text, default="")
    image_path = Column(String, default="")
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    zone = Column(String, index=True)  # coarse lat/lon grid cell, used for hotspots

    # Vision Agent output
    category = Column(String, index=True)  # pothole, garbage, water_leak, streetlight, flood_risk, other
    vision_confidence = Column(Float, default=0.0)
    vision_signal = Column(String, default="")  # which heuristic fired

    # Prediction Agent output
    severity = Column(String, default="low")  # low, medium, high, critical
    recurrence_risk = Column(Float, default=0.0)  # 0-1, chance this zone/category recurs
    zone_report_count = Column(Integer, default=1)

    # Resource Agent output
    assigned_crew = Column(String, default="")
    eta_hours = Column(Float, default=0.0)

    # Emergency Agent output
    is_emergency = Column(Integer, default=0)  # 0/1
    emergency_note = Column(Text, default="")

    status = Column(String, default="open")  # open, in_progress, resolved
    created_at = Column(DateTime, default=datetime.utcnow)


def init_db():
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
