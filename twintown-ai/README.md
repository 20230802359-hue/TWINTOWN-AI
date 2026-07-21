# TwinTown AI — Working Prototype

AI-powered digital twin for smarter small towns. Citizens report issues (potholes,
garbage overflow, water leaks, broken streetlights, flood risk) with a photo; a
chain of AI agents classifies, predicts risk, and routes the report to the right
municipal crew — the same flow from the pitch deck's architecture slide, actually running.

```
Citizen → Vision Agent → Prediction Agent → Resource Agent → Emergency Agent → Dashboard
```

## What's real vs. stubbed

This is a prototype meant to be built on, not a finished product:

| Piece | Status |
|---|---|
| Citizen report flow (upload, geolocation, submit) | ✅ Real, fully working |
| Agent pipeline orchestration (FastAPI) | ✅ Real |
| Prediction Agent (zone-based recurrence risk, severity escalation) | ✅ Real logic |
| Resource Agent (crew assignment) | ✅ Real logic |
| Vision Agent (image classification) | ⚠️ Heuristic stub — see below |
| Database | ✅ Real (SQLite; swap for Postgres/Firebase later) |
| Municipality dashboard (live stats, charts, hotspots) | ✅ Real, polls the API |

**Vision Agent note:** classifying a civic-issue photo really needs a trained model.
Rather than fake it with a hardcoded answer, `backend/ai_agents.py` uses two real
signals today — a keyword match against the citizen's text description, and basic
image-statistics analysis (color/brightness) as a fallback — so the pipeline runs
end-to-end with zero API keys. `VisionAgent.classify()` is written as a single
swappable function; the natural next step is to replace its body with either:
- an `ultralytics` YOLOv8 model fine-tuned on pothole/garbage/etc. photos, or
- a call to OpenAI/Gemini vision for zero-shot classification.

## Project structure

```
twintown-ai/
├── backend/              FastAPI + SQLite
│   ├── main.py            API routes
│   ├── ai_agents.py        Vision / Prediction / Resource / Emergency agents
│   ├── database.py         SQLAlchemy models
│   └── requirements.txt
└── frontend/              React + Vite + Tailwind v4
    └── src/
        ├── pages/CitizenReport.jsx   report form + live agent animation
        ├── pages/Dashboard.jsx       municipality command view
        ├── components/               Nav, Pill
        └── api.js                    fetch wrappers for the backend
```

## Running it locally

**Backend** (Python 3.10+):
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
This creates `twintown.db` (SQLite) on first run and serves the API at `http://127.0.0.1:8000`.

**Frontend** (Node 18+), in a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the printed local URL. The app talks to `http://127.0.0.1:8000` by default —
override with a `VITE_API_BASE` env var if you deploy the backend elsewhere.

## Try it

1. Open the app → **Report an Issue** → upload any photo, optionally describe it
   (e.g. "pothole" or "water leak" steers the classifier), allow location, submit.
2. Watch the four agents light up as the request runs, then see the ticket:
   category, confidence, severity, recurrence risk, assigned crew.
3. Switch to **Municipality Dashboard** to see it aggregated live — category/severity
   charts and a "Predicted Hotspots" panel that lights up once the same zone gets
   2+ reports (the Prediction Agent escalating a repeat problem-spot).

## Natural next steps

- Swap the Vision Agent stub for a real YOLOv8 model or vision LLM call
- Move SQLite → Postgres or Firebase (matches the original tech-stack slide)
- Add the Google Maps view from the architecture slide (issue pins over the map)
- Add auth so municipal staff can update issue status from the dashboard
- Deploy: frontend → Vercel, backend → Railway (as in the pitch deck)
