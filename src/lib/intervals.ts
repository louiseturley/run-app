// The app's side of the intervals.icu routes. Sends Louise's sign-in token so the server knows it's her.
import { supabase, supabaseConfigured } from "./supabase";
import type { GarminRun, Lap } from "./types";

export type GarminError = "not_configured" | "bad_key" | "unreachable" | "offline" | "not_signed_in";

export class GarminFetchError extends Error {
  constructor(public code: GarminError) {
    super(code);
  }
}

async function get<T>(path: string, method: "GET" | "POST" = "GET"): Promise<T> {
  const headers: Record<string, string> = {};
  if (supabaseConfigured) {
    const { data } = await supabase().auth.getSession();
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  let res: Response;
  try {
    res = await fetch(path, { method, headers, cache: "no-store" });
  } catch {
    throw new GarminFetchError(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "unreachable");
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    const code = body.error;
    throw new GarminFetchError(code === "not_configured" || code === "bad_key" || code === "not_signed_in" ? code : "unreachable");
  }
  return body;
}

export async function fetchRuns(oldest: string, newest: string): Promise<GarminRun[]> {
  return (await get<{ runs: GarminRun[] }>(`/api/intervals/runs?oldest=${oldest}&newest=${newest}`)).runs;
}

export async function fetchLaps(externalId: string): Promise<Lap[]> {
  return (await get<{ laps: Lap[] }>(`/api/intervals/laps?id=${encodeURIComponent(externalId)}`)).laps;
}

export interface HrTrace {
  t: number[];
  hr: number[];
}

/** One run's heart rate over time. Kept on the phone once fetched, since a finished run's trace never changes. */
export async function fetchHrTrace(externalId: string): Promise<HrTrace | null> {
  const key = `hr:${externalId}`;
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved) as HrTrace;
  } catch {}
  const trace = (await get<{ trace: HrTrace | null }>(`/api/intervals/hr?id=${encodeURIComponent(externalId)}`)).trace;
  if (trace) {
    try {
      localStorage.setItem(key, JSON.stringify(trace));
    } catch {}
  }
  return trace;
}

export async function fetchStatus(): Promise<{ connected: boolean; name?: string | null; error?: GarminError }> {
  return get(`/api/intervals/status`);
}

/** Puts the coming runs on the intervals.icu calendar, which sends them to the watch. The server reads the plan itself. */
export async function sendPlanToWatch(): Promise<{ added: number; removed: number }> {
  return get(`/api/intervals/plan`, "POST");
}
