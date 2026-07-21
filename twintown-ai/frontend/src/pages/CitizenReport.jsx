import { useEffect, useRef, useState } from "react";
import { submitReport, imageUrl } from "../api.js";
import Pill from "../components/Pill.jsx";
import { categoryMeta, severityMeta } from "../theme.js";

const STAGES = [
  { key: "citizen", label: "Citizen" },
  { key: "vision", label: "Vision Agent" },
  { key: "prediction", label: "Prediction Agent" },
  { key: "resource", label: "Resource Agent" },
  { key: "emergency", label: "Emergency Agent" },
  { key: "dashboard", label: "Dashboard" },
];

export default function CitizenReport() {
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [activeStage, setActiveStage] = useState(-1);
  const timers = useRef([]);

  useEffect(() => {
    return () => timers.current.forEach(clearTimeout);
  }, []);

  function onFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function useMyLocation() {
    setLocateError("");
    if (!navigator.geolocation) {
      setLocateError("Geolocation isn't available in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        setLocateError(err.message || "Couldn't get your location.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function reset() {
    setDescription("");
    setImageFile(null);
    setImagePreview(null);
    setCoords(null);
    setResult(null);
    setActiveStage(-1);
    setError("");
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    setSubmitting(true);
    setActiveStage(0);

    try {
      const data = await submitReport({
        description,
        latitude: coords?.lat,
        longitude: coords?.lon,
        imageFile,
      });

      // Reveal the pipeline stage-by-stage using the real response data —
      // this is a presentation delay, not fake data; every field shown was
      // already computed by the backend agents above.
      const delays = [350, 700, 700, 700, 700];
      let acc = 0;
      delays.forEach((d, i) => {
        acc += d;
        timers.current.push(
          setTimeout(() => setActiveStage(i + 1), acc)
        );
      });
      timers.current.push(
        setTimeout(() => {
          setResult(data);
          setSubmitting(false);
        }, acc + 250)
      );
    } catch (err) {
      setError(err.message || "Something went wrong submitting the report.");
      setSubmitting(false);
      setActiveStage(-1);
    }
  }

  const running = submitting;
  const cat = result ? categoryMeta(result.vision.category) : null;
  const sev = result ? severityMeta(result.prediction.severity) : null;

  return (
    <div className="grid-paper min-h-[calc(100vh-73px)]">
      <div className="max-w-5xl mx-auto px-5 py-12">
        <div className="mb-10">
          <span className="font-mono text-xs uppercase tracking-widest text-paint-orange">
            Citizen → Vision → Prediction → Resource → Emergency → Dashboard
          </span>
          <h1 className="stencil text-4xl md:text-5xl mt-2 text-ink">Report an Issue</h1>
          <p className="text-ink-soft mt-2 max-w-xl">
            Snap a photo, tell us what's wrong, drop a pin. A chain of agents classifies,
            predicts risk, and routes it to the crew that handles it — same as marking a
            line before you dig.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Form */}
          <form
            onSubmit={onSubmit}
            className="bg-white/70 backdrop-blur-sm border border-ink/10 rounded-2xl p-6 shadow-sm"
          >
            <label className="block mb-4">
              <span className="stencil text-xs text-ink-soft">Photo</span>
              <div className="mt-2">
                {imagePreview ? (
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Selected issue"
                      className="w-full h-48 object-cover rounded-xl border border-ink/10"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview(null);
                      }}
                      className="absolute top-2 right-2 bg-asphalt text-concrete text-xs font-mono px-2 py-1 rounded-full"
                    >
                      remove
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-48 rounded-xl border-2 border-dashed border-ink/20 cursor-pointer hover:border-paint-orange transition-colors">
                    <span className="text-3xl">📷</span>
                    <span className="font-mono text-xs text-ink-soft mt-2">
                      tap to upload a photo
                    </span>
                    <input type="file" accept="image/*" className="hidden" onChange={onFileChange} />
                  </label>
                )}
              </div>
            </label>

            <label className="block mb-4">
              <span className="stencil text-xs text-ink-soft">Description (optional)</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder='e.g. "pothole" or "water leak on main street"'
                rows={3}
                className="mt-2 w-full rounded-xl border border-ink/15 px-3 py-2 text-sm focus:border-paint-orange outline-none bg-white"
              />
              <span className="block mt-1 text-[11px] text-ink-soft/70 font-mono">
                a clear keyword here steers the Vision Agent's classification
              </span>
            </label>

            <div className="mb-6">
              <span className="stencil text-xs text-ink-soft">Location</span>
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={useMyLocation}
                  disabled={locating}
                  className="stencil text-xs px-4 py-2 rounded-full border border-ink/20 hover:border-paint-blue disabled:opacity-50"
                >
                  {locating ? "locating…" : coords ? "location set ✓" : "use my location"}
                </button>
                {coords && (
                  <span className="font-mono text-[11px] text-ink-soft">
                    {coords.lat.toFixed(4)}, {coords.lon.toFixed(4)}
                  </span>
                )}
              </div>
              {locateError && (
                <p className="text-[11px] text-paint-red mt-1">{locateError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={running}
              className="stencil w-full py-3 rounded-xl bg-paint-orange text-white hover:brightness-95 disabled:opacity-60 transition"
            >
              {running ? "Routing report…" : "Submit Report"}
            </button>
            {error && <p className="text-sm text-paint-red mt-3">{error}</p>}
          </form>

          {/* Pipeline + result */}
          <div className="flex flex-col gap-6">
            <PipelineTrail activeStage={activeStage} category={result?.vision?.category} />

            {result ? (
              <TicketCard result={result} cat={cat} sev={sev} onNew={reset} />
            ) : (
              !running && (
                <div className="border border-dashed border-ink/15 rounded-2xl p-6 text-center text-ink-soft font-mono text-sm">
                  Submit a report to watch the agents run and see your ticket appear here.
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PipelineTrail({ activeStage, category }) {
  const cat = category ? categoryMeta(category) : null;
  const lineColor = cat ? cat.color : "#8a8d91";

  return (
    <div className="bg-asphalt rounded-2xl px-5 py-6 dark-grid-paper">
      <svg viewBox="0 0 560 90" className="w-full h-auto">
        <line
          x1="40" y1="45" x2="520" y2="45"
          stroke={activeStage >= 0 ? lineColor : "#4a4e53"}
          strokeWidth="3"
          className={activeStage >= 0 ? "paint-dash paint-dash-animate" : ""}
        />
        {STAGES.map((s, i) => {
          const x = 40 + (i * 480) / (STAGES.length - 1);
          const lit = activeStage >= i;
          return (
            <g key={s.key}>
              <circle
                cx={x}
                cy={45}
                r={lit ? 9 : 6}
                fill={lit ? lineColor : "#3a3d42"}
                stroke={lit ? "#fff" : "none"}
                strokeWidth="1.5"
                className={lit && activeStage === i ? "pulse-dot" : ""}
              />
              <text
                x={x}
                y={72}
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize="9.5"
                fill={lit ? "#eae5da" : "#6b6f74"}
              >
                {s.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function TicketCard({ result, cat, sev, onNew }) {
  const emergency = result.emergency.is_emergency;
  return (
    <div className="bg-white rounded-2xl border border-ink/10 shadow-sm overflow-hidden">
      <div
        className="px-5 py-3 flex items-center justify-between text-white"
        style={{ background: emergency ? "#d62828" : "#1e2124" }}
      >
        <span className="font-mono text-xs tracking-widest">{result.ticket_code}</span>
        {emergency && (
          <span className="stencil text-[11px] bg-white text-paint-red px-2 py-0.5 rounded-full">
            Emergency
          </span>
        )}
      </div>

      <div className="ticket-edge px-5 pt-5 pb-6">
        <div className="flex items-center gap-2 mb-4">
          <Pill color={cat.color}>{cat.label}</Pill>
          <Pill color={sev.color}>{sev.label} severity</Pill>
        </div>

        <dl className="grid grid-cols-2 gap-y-3 text-sm">
          <dt className="text-ink-soft">Vision confidence</dt>
          <dd className="font-mono text-right">{Math.round(result.vision.confidence * 100)}%</dd>

          <dt className="text-ink-soft">Recurrence risk</dt>
          <dd className="font-mono text-right">{Math.round(result.prediction.recurrence_risk * 100)}%</dd>

          <dt className="text-ink-soft">Zone report count</dt>
          <dd className="font-mono text-right">{result.prediction.zone_report_count}</dd>

          <dt className="text-ink-soft">Assigned crew</dt>
          <dd className="text-right">{result.resource.assigned_crew}</dd>

          <dt className="text-ink-soft">Estimated response</dt>
          <dd className="font-mono text-right">{result.resource.eta_hours}h</dd>
        </dl>

        <p className="mt-4 text-[11px] font-mono text-ink-soft/70 border-t border-ink/10 pt-3">
          {result.vision.signal}
        </p>
        {emergency && (
          <p className="mt-2 text-xs text-paint-red">{result.emergency.note}</p>
        )}

        <button
          onClick={onNew}
          className="stencil mt-5 text-xs px-4 py-2 rounded-full border border-ink/20 hover:border-paint-orange"
        >
          File another report
        </button>
      </div>
    </div>
  );
}
