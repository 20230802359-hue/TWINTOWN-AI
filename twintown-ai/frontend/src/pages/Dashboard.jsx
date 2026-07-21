import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { fetchReports, fetchStats, updateReportStatus, imageUrl } from "../api.js";
import Pill from "../components/Pill.jsx";
import { CATEGORY_META, categoryMeta, severityMeta } from "../theme.js";

const POLL_MS = 5000;

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function load() {
    try {
      const [s, r] = await Promise.all([fetchStats(), fetchReports()]);
      setStats(s);
      setReports(r);
      setErr("");
    } catch (e) {
      setErr(e.message || "Couldn't reach the backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, []);

  async function onStatusChange(id, status) {
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    try {
      await updateReportStatus(id, status);
      load();
    } catch {
      load();
    }
  }

  if (loading) {
    return (
      <div className="grid-paper min-h-[calc(100vh-73px)] flex items-center justify-center font-mono text-ink-soft">
        loading dashboard…
      </div>
    );
  }

  if (err) {
    return (
      <div className="grid-paper min-h-[calc(100vh-73px)] flex items-center justify-center">
        <div className="text-center max-w-sm">
          <p className="text-paint-red font-mono text-sm">{err}</p>
          <p className="text-ink-soft text-sm mt-2">
            Make sure the backend is running at the URL set by VITE_API_BASE (defaults to
            http://127.0.0.1:8000).
          </p>
        </div>
      </div>
    );
  }

  const categoryData = Object.entries(stats.by_category || {}).map(([key, count]) => ({
    name: categoryMeta(key).label,
    count,
    color: categoryMeta(key).color,
  }));

  const severityOrder = ["low", "medium", "high", "critical"];
  const severityData = severityOrder
    .filter((k) => stats.by_severity?.[k])
    .map((key) => ({
      name: severityMeta(key).label,
      count: stats.by_severity[key],
      color: severityMeta(key).color,
    }));

  return (
    <div className="grid-paper min-h-[calc(100vh-73px)] pb-16">
      {/* Stat strip */}
      <div className="dark-grid-paper text-concrete">
        <div className="max-w-6xl mx-auto px-5 py-8 grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatBlock label="Total Reports" value={stats.total} />
          <StatBlock label="Open" value={stats.open} accent="#ffc24c" />
          <StatBlock label="Resolved" value={stats.resolved} accent="#2e8b57" />
          <StatBlock label="Emergency" value={stats.emergency} accent="#d62828" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-5 mt-10 grid lg:grid-cols-3 gap-8">
        {/* Charts */}
        <div className="lg:col-span-2 flex flex-col gap-8">
          <ChartCard title="Reports by category">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={categoryData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#1e212115" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fontFamily: "var(--font-mono)" }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={140}
                  tick={{ fontSize: 12, fontFamily: "var(--font-body)" }}
                />
                <Tooltip cursor={{ fill: "rgba(30,33,36,0.04)" }} />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {categoryData.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Reports by severity">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={severityData} margin={{ top: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e212115" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fontFamily: "var(--font-body)" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fontFamily: "var(--font-mono)" }} />
                <Tooltip cursor={{ fill: "rgba(30,33,36,0.04)" }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {severityData.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <div className="bg-white/70 border border-ink/10 rounded-2xl p-5">
            <h2 className="stencil text-sm text-ink-soft mb-4">Recent tickets</h2>
            <div className="flex flex-col gap-3 max-h-[520px] overflow-y-auto pr-1">
              {reports.length === 0 && (
                <p className="text-ink-soft font-mono text-sm">No reports yet.</p>
              )}
              {reports.map((r) => (
                <TicketRow key={r.id} report={r} onStatusChange={onStatusChange} />
              ))}
            </div>
          </div>
        </div>

        {/* Hotspots */}
        <div className="flex flex-col gap-6">
          <div className="bg-asphalt text-concrete rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-1">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-paint-red pulse-dot" />
              </span>
              <h2 className="stencil text-sm">Predicted Hotspots</h2>
            </div>
            <p className="font-mono text-[11px] text-concrete/50 mb-4">
              zones with 2+ reports of the same issue — the Prediction Agent escalating a
              repeat problem-spot
            </p>
            <div className="flex flex-col gap-3">
              {(stats.hotspots || []).length === 0 && (
                <p className="text-concrete/50 font-mono text-xs">
                  None yet — hotspots appear once a zone gets a second matching report.
                </p>
              )}
              {(stats.hotspots || []).map((h, i) => {
                const cat = categoryMeta(h.category);
                return (
                  <div
                    key={i}
                    className="rounded-xl border border-concrete/15 px-4 py-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: cat.color }} />
                        <span className="text-sm">{cat.label}</span>
                      </div>
                      <span className="font-mono text-[10px] text-concrete/40">zone {h.zone}</span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sm">{h.count}×</div>
                      <div className="font-mono text-[10px] text-concrete/50">
                        {Math.round(h.recurrence_risk * 100)}% risk
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white/70 border border-ink/10 rounded-2xl p-5">
            <h2 className="stencil text-sm text-ink-soft mb-4">Crew load</h2>
            <div className="flex flex-col gap-2">
              {Object.entries(stats.by_crew || {}).map(([crew, count]) => (
                <div key={crew} className="flex items-center justify-between text-sm">
                  <span>{crew}</span>
                  <span className="font-mono text-ink-soft">{count}</span>
                </div>
              ))}
              {Object.keys(stats.by_crew || {}).length === 0 && (
                <p className="text-ink-soft font-mono text-xs">No assignments yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBlock({ label, value, accent = "#ff6a13" }) {
  return (
    <div>
      <div className="stencil text-3xl md:text-4xl" style={{ color: accent }}>
        {value}
      </div>
      <div className="font-mono text-[11px] text-concrete/50 mt-1">{label}</div>
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <div className="bg-white/70 border border-ink/10 rounded-2xl p-5">
      <h2 className="stencil text-sm text-ink-soft mb-4">{title}</h2>
      {children}
    </div>
  );
}

function TicketRow({ report, onStatusChange }) {
  const cat = categoryMeta(report.category);
  const sev = severityMeta(report.severity);
  return (
    <div className="border border-ink/10 rounded-xl p-4 flex items-start gap-4">
      {report.image_path ? (
        <img
          src={imageUrl(report.image_path)}
          alt=""
          className="w-16 h-16 rounded-lg object-cover border border-ink/10 flex-shrink-0"
        />
      ) : (
        <div className="w-16 h-16 rounded-lg bg-ink/5 flex-shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono text-xs text-ink-soft">{report.ticket_code}</span>
          <Pill color={cat.color}>{cat.label}</Pill>
          <Pill color={sev.color}>{sev.label}</Pill>
          {report.is_emergency && <Pill color="#d62828">Emergency</Pill>}
        </div>
        {report.description && (
          <p className="text-sm text-ink mt-1.5 truncate">{report.description}</p>
        )}
        <p className="text-[11px] text-ink-soft/70 font-mono mt-1">
          {report.assigned_crew} · ETA {report.eta_hours}h
        </p>
      </div>
      <select
        value={report.status}
        onChange={(e) => onStatusChange(report.id, e.target.value)}
        className="font-mono text-xs border border-ink/15 rounded-lg px-2 py-1.5 bg-white flex-shrink-0"
      >
        <option value="open">open</option>
        <option value="in_progress">in progress</option>
        <option value="resolved">resolved</option>
      </select>
    </div>
  );
}
