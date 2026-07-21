import { Routes, Route } from "react-router-dom";
import Nav from "./components/Nav.jsx";
import CitizenReport from "./pages/CitizenReport.jsx";
import Dashboard from "./pages/Dashboard.jsx";

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<CitizenReport />} />
          <Route path="/dashboard" element={<Dashboard />} />
        </Routes>
      </main>
      <footer className="text-center py-6 font-mono text-[11px] text-ink-soft/60">
        TwinTown AI — working prototype · vision agent runs on heuristics, everything else is real
      </footer>
    </div>
  );
}
