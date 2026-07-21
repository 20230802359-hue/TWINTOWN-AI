import { NavLink } from "react-router-dom";

const linkBase =
  "stencil text-sm px-4 py-2 rounded-full transition-colors duration-150 border";

export default function Nav() {
  return (
    <header className="sticky top-0 z-30 bg-asphalt text-concrete">
      <div className="max-w-6xl mx-auto flex items-center justify-between px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full rounded-full bg-paint-orange pulse-dot" />
          </span>
          <div>
            <div className="stencil text-lg leading-none tracking-wide">TwinTown AI</div>
            <div className="font-mono text-[10px] text-concrete/50 leading-none mt-1">
              digital twin · prototype build
            </div>
          </div>
        </div>
        <nav className="flex items-center gap-2">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${linkBase} ${
                isActive
                  ? "bg-paint-orange border-paint-orange text-asphalt"
                  : "border-concrete/25 text-concrete/80 hover:border-concrete/60"
              }`
            }
          >
            Report an Issue
          </NavLink>
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `${linkBase} ${
                isActive
                  ? "bg-paint-orange border-paint-orange text-asphalt"
                  : "border-concrete/25 text-concrete/80 hover:border-concrete/60"
              }`
            }
          >
            Municipality Dashboard
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
