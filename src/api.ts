import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  status: number; data: any;
  constructor(status: number, message: string, data: any) { super(message); this.status = status; this.data = data; }
}

/** All server calls go through here. Non-GET calls always send JSON (the server requires it as CSRF protection). */
export async function api<T = any>(path: string, method = 'GET', body?: any): Promise<T> {
  const r = await fetch('/api' + path, {
    method, credentials: 'same-origin',
    headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(r.status, data?.error || 'Something went wrong. Please try again.', data);
  return data as T;
}
export const post = <T = any>(path: string, body?: any) => api<T>(path, 'POST', body);
export const patch = <T = any>(path: string, body?: any) => api<T>(path, 'PATCH', body);
export const newKey = () => crypto.randomUUID();

/** Load data for a page. `reload()` refetches; `setData` lets an action replace the data with the server's response. */
export function useApi<T = any>(path: string | null, poll?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!!path);
  const live = useRef(true);
  const load = useCallback(async (quiet = false) => {
    if (!path) return;
    if (!quiet) setLoading(true);
    try { const d = await api<T>(path); if (live.current) { setData(d); setError(null); } }
    catch (e: any) { if (live.current) setError(e); }
    finally { if (live.current) setLoading(false); }
  }, [path]);
  useEffect(() => { live.current = true; load(); return () => { live.current = false; }; }, [load]);
  useEffect(() => { if (!poll) return; const t = setInterval(() => load(true), poll); return () => clearInterval(t); }, [poll, load]);
  return { data, error, loading, reload: () => load(true), setData };
}

export const eur = (minor: number) => `€${(minor / 100).toFixed(2)}`;
export const fmtDate = (d: string | number | null | undefined, withTime = false) =>
  d == null ? '—' : new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
export const daysUntil = (ms: number, now: number) => Math.max(0, Math.ceil((ms - now) / 86_400_000));
