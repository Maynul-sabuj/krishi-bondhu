// Small client for the Express backend. The app uses it only when a backend is reachable:
// in `npm run dev` (Vite proxies /api) or when VITE_API_URL is set at build time.
// Without it (e.g. the static GitHub Pages site) every screen keeps its sample data.
import { useCallback, useEffect, useState } from "react";

const ROOT = import.meta.env.VITE_API_URL ?? "";
/** URL of a photo served by the backend, e.g. mediaUrl("listing", 3). */
export const mediaUrl = (kind, id) => `${ROOT}/api/images/${kind}/${id}`;
export const apiConfigured = import.meta.env.DEV || Boolean(import.meta.env.VITE_API_URL);
const KEY = "kb-session";

// sessionStorage, so a farmer tab and a buyer tab can be signed in side by side.
export function getSession() {
  try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; }
}
export function setSession(s) {
  try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}
export function clearSession() {
  try { sessionStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
// The signed-in user if they have this role, otherwise null (= show sample data).
export function liveUser(role) {
  const s = getSession();
  return apiConfigured && s?.user.role === role ? s.user : null;
}

export async function api(path, { method = "GET", body } = {}) {
  const token = getSession()?.token;
  const res = await fetch(`${ROOT}/api${path}`, {
    method,
    headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) clearSession();
    throw Object.assign(new Error(data.error || "Request failed"), { status: res.status, data });
  }
  return data;
}

// Open a private file (e.g. a certificate) in a new tab. It needs the sign-in header, so it is fetched as a blob first.
export async function openFile(path) {
  const w = window.open("", "_blank"); // opened now, inside the click, so pop-up blockers allow it
  try {
    const token = getSession()?.token;
    const res = await fetch(`${ROOT}/api${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Could not open the file");
    const url = URL.createObjectURL(await res.blob());
    if (w) w.location.href = url; else window.location.href = url;
  } catch (e) {
    w?.close();
    throw e;
  }
}

// GET `path` when it is not null. Returns { data, error, reload }.
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null });
  const reload = useCallback(() => {
    if (!path) return;
    api(path).then((data) => setState({ data, error: null }), (e) => setState({ data: null, error: e.message }));
  }, [path]);
  useEffect(reload, [reload]);
  return { ...state, reload };
}

// Public platform totals; null when no backend answers.
export function useStats() {
  return useApi(apiConfigured ? "/stats" : null).data;
}

const UNITS = { kg: ["কেজি", "kg"], pcs: ["পিস", "pcs"], maund: ["মণ", "maund"] };
export const unitLabel = (u) => UNITS[u] ?? [u, u];
