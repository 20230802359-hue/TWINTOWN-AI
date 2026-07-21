const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

async function handle(res) {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || JSON.stringify(body);
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function submitReport({ description, latitude, longitude, imageFile }) {
  const form = new FormData();
  form.append("description", description || "");
  if (latitude != null) form.append("latitude", latitude);
  if (longitude != null) form.append("longitude", longitude);
  if (imageFile) form.append("image", imageFile);

  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "POST",
    body: form,
  });
  return handle(res);
}

export async function fetchReports(limit = 200) {
  const res = await fetch(`${API_BASE}/api/reports?limit=${limit}`);
  return handle(res);
}

export async function fetchStats() {
  const res = await fetch(`${API_BASE}/api/stats`);
  return handle(res);
}

export async function updateReportStatus(id, status) {
  const form = new FormData();
  form.append("status", status);
  const res = await fetch(`${API_BASE}/api/reports/${id}/status`, {
    method: "PATCH",
    body: form,
  });
  return handle(res);
}

export function imageUrl(path) {
  if (!path) return null;
  return `${API_BASE}${path}`;
}

export const API_BASE_URL = API_BASE;
