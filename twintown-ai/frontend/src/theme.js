// Shared "utility locate paint" color language: each civic-issue category
// maps to the color a real utility crew would spray-paint on the pavement
// for that kind of line/asset, so the color coding in the UI means the same
// thing a field crew already reads on the street.

export const CATEGORY_META = {
  pothole: { label: "Pothole", color: "#ff6a13", swatch: "bg-paint-orange" },
  garbage: { label: "Garbage Overflow", color: "#7a8450", swatch: "bg-[#7a8450]" },
  water_leak: { label: "Water Leak", color: "#0072ce", swatch: "bg-paint-blue" },
  streetlight: { label: "Broken Streetlight", color: "#ffc24c", swatch: "bg-paint-yellow" },
  flood_risk: { label: "Flood Risk", color: "#00b3c6", swatch: "bg-[#00b3c6]" },
  other: { label: "Other", color: "#8a8d91", swatch: "bg-[#8a8d91]" },
};

export const SEVERITY_META = {
  low: { label: "Low", color: "#2e8b57" },
  medium: { label: "Medium", color: "#ffc24c" },
  high: { label: "High", color: "#ff6a13" },
  critical: { label: "Critical", color: "#d62828" },
};

export function categoryMeta(category) {
  return CATEGORY_META[category] || CATEGORY_META.other;
}

export function severityMeta(severity) {
  return SEVERITY_META[severity] || SEVERITY_META.low;
}
