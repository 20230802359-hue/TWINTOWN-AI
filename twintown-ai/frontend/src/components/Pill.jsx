export default function Pill({ color = "#8a8d91", children, outlined = false }) {
  if (outlined) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-mono font-medium border"
        style={{ borderColor: color, color }}
      >
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
        {children}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-mono font-medium text-white"
      style={{ backgroundColor: color }}
    >
      {children}
    </span>
  );
}
