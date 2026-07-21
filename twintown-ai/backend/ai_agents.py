"""
TwinTown AI — agent pipeline

Citizen -> VisionAgent -> PredictionAgent -> ResourceAgent -> EmergencyAgent -> Dashboard

Every agent is a small, independent, swappable class with one entry point
(`.run()` or `.classify()`), so any single stage can be replaced without
touching the others. That's deliberate: the Vision Agent below is the one
piece that's a heuristic stand-in for a trained model, and it's written so
swapping it for a real model is a one-function change.
"""

import io
import statistics
from collections import Counter
from dataclasses import dataclass, field
from typing import Optional

from PIL import Image

CATEGORIES = ["pothole", "garbage", "water_leak", "streetlight", "flood_risk", "other"]

# Keyword signals a citizen's free-text description gives us for free.
KEYWORD_MAP = {
    "pothole": ["pothole", "pot hole", "hole in road", "road damage", "crack in road", "asphalt"],
    "garbage": ["garbage", "trash", "waste", "overflow", "bin", "dump", "litter", "rubbish"],
    "water_leak": ["water leak", "leak", "pipe burst", "burst pipe", "flooding pipe", "hydrant"],
    "streetlight": ["streetlight", "street light", "lamp", "lamppost", "light out", "dark street"],
    "flood_risk": ["flood", "flooding", "drain", "drainage", "standing water", "waterlogged"],
}

CREW_MAP = {
    "pothole": "Roads & Paving Crew",
    "garbage": "Sanitation Crew",
    "water_leak": "Water Utility Crew",
    "streetlight": "Electrical Crew",
    "flood_risk": "Stormwater & Drainage Crew",
    "other": "General Field Crew",
}

BASE_ETA_HOURS = {
    "pothole": 72,
    "garbage": 24,
    "water_leak": 6,
    "streetlight": 48,
    "flood_risk": 12,
    "other": 96,
}


@dataclass
class VisionResult:
    category: str
    confidence: float
    signal: str  # human-readable explanation of what drove the classification


@dataclass
class PredictionResult:
    severity: str
    recurrence_risk: float
    zone_report_count: int


@dataclass
class ResourceResult:
    assigned_crew: str
    eta_hours: float


@dataclass
class EmergencyResult:
    is_emergency: bool
    note: str


class VisionAgent:
    """
    Classifies a citizen-submitted photo + description into a civic-issue category.

    NOTE — this is the one stubbed agent in the pipeline (see README). It uses
    two real, non-fake signals so the pipeline runs end-to-end with zero API
    keys:
      1. Keyword match against the citizen's text description (strong signal
         when present).
      2. Basic image statistics (average color / brightness / saturation) as
         a fallback heuristic when there's no usable text.

    To upgrade: replace the body of `classify()` with a call to a fine-tuned
    YOLOv8 model (ultralytics) or a vision LLM (OpenAI/Gemini), and return the
    same VisionResult shape. Everything downstream is unaffected.
    """

    def classify(self, image_bytes: Optional[bytes], description: str) -> VisionResult:
        text_hit = self._classify_from_text(description or "")
        if text_hit:
            category, matched = text_hit
            return VisionResult(
                category=category,
                confidence=0.86,
                signal=f"keyword match: \"{matched}\" in description",
            )

        if image_bytes:
            return self._classify_from_image_stats(image_bytes)

        return VisionResult(category="other", confidence=0.25, signal="no text or image signal available")

    def _classify_from_text(self, description: str):
        text = description.lower()
        for category, keywords in KEYWORD_MAP.items():
            for kw in keywords:
                if kw in text:
                    return category, kw
        return None

    def _classify_from_image_stats(self, image_bytes: bytes) -> VisionResult:
        try:
            img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            img.thumbnail((128, 128))
            pixels = list(img.getdata())
            r = statistics.fmean(p[0] for p in pixels)
            g = statistics.fmean(p[1] for p in pixels)
            b = statistics.fmean(p[2] for p in pixels)
            brightness = (r + g + b) / 3
        except Exception:
            return VisionResult(category="other", confidence=0.2, signal="image unreadable, defaulted")

        # Heuristics grounded in the real average color of the photo:
        # dark, low-saturation, gray-toned images read as asphalt/pothole;
        # blue-dominant images read as standing water / leaks; bright,
        # warm/mixed images read as garbage; very dark small patches read as
        # a streetlight photographed at night.
        if b > r and b > g and b > 90:
            return VisionResult(
                category="water_leak" if brightness > 110 else "flood_risk",
                confidence=0.55,
                signal=f"image stats: blue-dominant tone (avg RGB {r:.0f},{g:.0f},{b:.0f})",
            )
        if brightness < 60:
            return VisionResult(
                category="streetlight",
                confidence=0.5,
                signal=f"image stats: low overall brightness ({brightness:.0f}/255) — likely a night photo",
            )
        if abs(r - g) < 12 and abs(g - b) < 12 and 60 <= brightness <= 140:
            return VisionResult(
                category="pothole",
                confidence=0.5,
                signal=f"image stats: neutral gray tone typical of asphalt (avg RGB {r:.0f},{g:.0f},{b:.0f})",
            )
        return VisionResult(
            category="garbage",
            confidence=0.45,
            signal=f"image stats: mixed/warm tone (avg RGB {r:.0f},{g:.0f},{b:.0f}), defaulted to garbage",
        )


class PredictionAgent:
    """
    Estimates severity and recurrence risk for a zone. Real logic: it looks
    at how many prior reports exist in the same coarse geographic zone
    (0.005-degree grid cell, ~500m) for the same category, and escalates
    severity/risk as that count grows — a simple but genuine recurrence
    model, not a hardcoded number.
    """

    SEVERITY_BY_CATEGORY_BASE = {
        "pothole": "medium",
        "garbage": "low",
        "water_leak": "high",
        "streetlight": "medium",
        "flood_risk": "high",
        "other": "low",
    }

    ORDER = ["low", "medium", "high", "critical"]

    def run(self, category: str, zone_prior_count: int, vision_confidence: float) -> PredictionResult:
        base = self.ORDER.index(self.SEVERITY_BY_CATEGORY_BASE.get(category, "low"))

        # Escalate severity as the same zone/category recurs.
        escalation = min(zone_prior_count // 2, 2)  # every 2 prior reports bumps severity once, capped
        severity_idx = min(base + escalation, len(self.ORDER) - 1)
        severity = self.ORDER[severity_idx]

        # Recurrence risk: grows with prior reports in the zone, tempered by
        # how confident we are this classification is even correct.
        raw_risk = 1 - (1 / (1 + zone_prior_count * 0.6))
        recurrence_risk = round(min(raw_risk * (0.6 + 0.4 * vision_confidence), 0.98), 2)

        return PredictionResult(
            severity=severity,
            recurrence_risk=recurrence_risk,
            zone_report_count=zone_prior_count + 1,
        )


class ResourceAgent:
    """Assigns the right municipal crew and a rough ETA based on category + severity."""

    SEVERITY_ETA_MULTIPLIER = {"low": 1.4, "medium": 1.0, "high": 0.55, "critical": 0.2}

    def run(self, category: str, severity: str) -> ResourceResult:
        crew = CREW_MAP.get(category, "General Field Crew")
        base_eta = BASE_ETA_HOURS.get(category, 96)
        eta = round(base_eta * self.SEVERITY_ETA_MULTIPLIER.get(severity, 1.0), 1)
        return ResourceResult(assigned_crew=crew, eta_hours=eta)


class EmergencyAgent:
    """Flags reports that should bypass the normal queue."""

    def run(self, category: str, severity: str, recurrence_risk: float) -> EmergencyResult:
        if severity == "critical":
            return EmergencyResult(
                is_emergency=True,
                note="Critical severity — routed for immediate dispatch, bypassing standard queue.",
            )
        if category in ("water_leak", "flood_risk") and severity == "high":
            return EmergencyResult(
                is_emergency=True,
                note="High-severity water/flood report — routed for priority dispatch.",
            )
        if recurrence_risk >= 0.85:
            return EmergencyResult(
                is_emergency=True,
                note="This zone has a very high recurrence pattern — flagged for engineering review, not just a repair.",
            )
        return EmergencyResult(is_emergency=False, note="")


def zone_for(lat: Optional[float], lon: Optional[float]) -> str:
    """Coarse ~500m grid cell used as a proxy 'zone' for hotspot detection."""
    if lat is None or lon is None:
        return "unknown"
    grid = 0.005
    zlat = round(lat / grid) * grid
    zlon = round(lon / grid) * grid
    return f"{zlat:.3f},{zlon:.3f}"
