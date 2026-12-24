// Talks to intervals.icu. Only the routes in src/app/api import this, so the API key never reaches the browser.
// Docs: https://intervals.icu/api-docs.html. Auth is basic auth, username "API_KEY", password = the key.
import { gunzipSync } from "node:zlib";
import type { GarminRun, Lap, PlannedSession } from "../types";
import { addDays } from "../dates";
import { lapsFromFit } from "./fit";
import { watchChanges, watchWindow, type CalendarEvent } from "../watch";

const BASE = "https://intervals.icu/api/v1";

export function intervalsConfig(): { athleteId: string; apiKey: string } | null {
  const athleteId = process.env.INTERVALS_ATHLETE_ID?.trim();
  const apiKey = process.env.INTERVALS_API_KEY?.trim();
  return athleteId && apiKey ? { athleteId, apiKey } : null;
}

export class IntervalsError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request(path: string, send?: { method: "POST" | "PUT"; body: unknown }): Promise<Response> {
  const cfg = intervalsConfig();
  if (!cfg) throw new IntervalsError(503, "not_configured");
  const auth = Buffer.from(`API_KEY:${cfg.apiKey}`).toString("base64");
  const res = await fetch(`${BASE}${path.replace("{athlete}", encodeURIComponent(cfg.athleteId))}`, {
    method: send?.method ?? "GET",
    headers: { Authorization: `Basic ${auth}`, Accept: "*/*", ...(send ? { "Content-Type": "application/json" } : {}) },
    body: send ? JSON.stringify(send.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new IntervalsError(res.status, res.status === 401 || res.status === 403 ? "bad_key" : `http_${res.status}`);
  return res;
}

async function call<T>(path: string, send?: { method: "POST" | "PUT"; body: unknown }): Promise<T> {
  return (await (await request(path, send)).json()) as T;
}

// ---- The bits of intervals.icu's replies we use ----

interface RawActivity {
  id: string | number;
  type?: string | null;
  start_date_local?: string | null;
  distance?: number | null;
  moving_time?: number | null;
  elapsed_time?: number | null;
  average_heartrate?: number | null;
  max_heartrate?: number | null;
}

interface RawInterval {
  distance?: number | null;
  moving_time?: number | null;
  elapsed_time?: number | null;
  average_heartrate?: number | null;
  max_heartrate?: number | null;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const whole = (v: unknown): number | null => {
  const n = num(v);
  return n === null ? null : Math.round(n);
};

/** "2026-12-23T18:42:11" -> "6:42 pm" */
function clockTime(local: string): string {
  const [h, m] = local.slice(11, 16).split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export function toRun(a: RawActivity): GarminRun | null {
  const distance = num(a.distance);
  const time = num(a.moving_time) ?? num(a.elapsed_time);
  if (!a.start_date_local || !distance || !time || distance < 100) return null;
  return {
    external_id: String(a.id),
    date: a.start_date_local.slice(0, 10),
    start_time: clockTime(a.start_date_local),
    distance_km: Math.round(distance) / 1000,
    time_s: Math.round(time),
    avg_pace_s_per_km: Math.round(time / (distance / 1000)),
    avg_hr: whole(a.average_heartrate),
    max_hr: whole(a.max_heartrate),
  };
}

export function toLap(i: RawInterval): Lap | null {
  const distance = num(i.distance) ?? 0;
  const time = num(i.moving_time) ?? num(i.elapsed_time);
  if (!time) return null;
  return {
    distance_m: Math.round(distance),
    time_s: Math.round(time),
    avg_pace_s_per_km: distance > 0 ? Math.round(time / (distance / 1000)) : null,
    avg_hr: whole(i.average_heartrate),
    max_hr: whole(i.max_heartrate),
  };
}

const isRun = (type: string | null | undefined) => /run/i.test(type ?? "");

// ---- What the routes call ----

export async function athleteName(): Promise<string | null> {
  const a = await call<{ name?: string | null; firstname?: string | null }>("/athlete/{athlete}");
  return a.firstname || a.name || null;
}

/** Runs between two dates, inclusive (local dates, "YYYY-MM-DD"). */
export async function runsBetween(oldest: string, newest: string): Promise<GarminRun[]> {
  const raw = await call<RawActivity[]>(`/athlete/{athlete}/activities?oldest=${oldest}&newest=${newest}`);
  return raw
    .filter((a) => isRun(a.type))
    .map(toRun)
    .filter((r): r is GarminRun => r !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface HrTrace {
  /** Seconds from the start, one per point. */
  t: number[];
  /** Heart rate (bpm) at each point. */
  hr: number[];
}

/** At most this many points come back, so the trace stays small; each is the average of its stretch. */
const TRACE_POINTS = 240;

/** Reads intervals.icu's streams reply: a list of { type, data }. Copes with "heartrate" or "fixed_heartrate". */
export function toHrTrace(raw: unknown): HrTrace | null {
  if (!Array.isArray(raw)) return null;
  const pick = (want: (type: string) => boolean): number[] | null => {
    const st = raw.find((x) => x && typeof x === "object" && typeof (x as { type?: unknown }).type === "string" && want((x as { type: string }).type));
    const data = st ? (st as { data?: unknown }).data : null;
    return Array.isArray(data) ? data.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : 0)) : null;
  };
  const hr = pick((t) => t === "heartrate") ?? pick((t) => t.includes("heartrate"));
  if (!hr || hr.filter((v) => v > 0).length < 10) return null;
  const time = pick((t) => t === "time");
  const t = time && time.length === hr.length ? time : hr.map((_, i) => i);
  const step = Math.max(1, Math.ceil(hr.length / TRACE_POINTS));
  const out: HrTrace = { t: [], hr: [] };
  for (let i = 0; i < hr.length; i += step) {
    const bit = hr.slice(i, i + step).filter((v) => v > 0);
    if (!bit.length) continue;
    out.t.push(Math.round(t[i]));
    out.hr.push(Math.round(bit.reduce((s, v) => s + v, 0) / bit.length));
  }
  return out;
}

/** One run's heart rate over time, or null when it has none. */
export async function hrTraceOf(activityId: string): Promise<HrTrace | null> {
  const raw = await call<unknown>(`/activity/${encodeURIComponent(activityId)}/streams.json?types=heartrate,time`);
  return toHrTrace(raw);
}

/** The laps in the file the watch recorded. Empty when intervals.icu can't give us the file. */
async function watchLapsOf(activityId: string): Promise<Lap[]> {
  try {
    const res = await request(`/activity/${encodeURIComponent(activityId)}/file`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    const zipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
    return lapsFromFit(zipped ? new Uint8Array(gunzipSync(bytes)) : bytes);
  } catch {
    return [];
  }
}

/**
 * The laps of one activity, in order. Empty when the run wasn't split. The watch's own laps come first, as they match
 * Garmin Connect; intervals.icu's are close, but too far out for something as short as a stride.
 */
export async function lapsOf(activityId: string): Promise<Lap[]> {
  const own = await watchLapsOf(activityId);
  if (own.length) return own;
  const raw = await call<{ icu_intervals?: RawInterval[] | null }>(`/activity/${encodeURIComponent(activityId)}/intervals`);
  return (raw.icu_intervals ?? []).map(toLap).filter((l): l is Lap => l !== null);
}

/**
 * Makes the intervals.icu calendar match the plan from today to the end of next week. intervals.icu then sends the
 * next 7 days to Garmin. New copies go on before old ones come off, so a failure never leaves a run missing.
 */
export async function sendPlan(sessions: PlannedSession[], today: string): Promise<{ added: number; removed: number }> {
  const { from, to } = watchWindow(today);
  if (from > to) return { added: 0, removed: 0 };
  // Look back two weeks as well, for a missed run that's been moved forward.
  const calendar = await call<CalendarEvent[]>(`/athlete/{athlete}/events?oldest=${addDays(today, -14)}&newest=${to}&category=WORKOUT`);
  const { add, remove } = watchChanges(sessions, calendar, today);
  if (add.length) await call(`/athlete/{athlete}/events/bulk?upsert=true`, { method: "POST", body: add });
  if (remove.length) await call(`/athlete/{athlete}/events/bulk-delete`, { method: "PUT", body: remove.map((e) => ({ id: e.id })) });
  return { added: add.length, removed: remove.length };
}
