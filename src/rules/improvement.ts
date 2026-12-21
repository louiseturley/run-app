// Section 3 of docs/rules.md: measuring improvement. Pure functions; every number is in rules.config.ts.
// Paces are seconds per km, dates "YYYY-MM-DD". Each metric returns null when there's nothing to compare yet.
import { IMPROVEMENT as I } from "./rules.config";

export type Trend = "improving" | "flat" | "declining";

const addDays = (d: string, n: number): string => {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/** The last 4 weeks (ending today) and the 4 weeks before. */
export function windows(today: string): { last: [string, string]; before: [string, string] } {
  return { last: [addDays(today, -(I.windowDays - 1)), today], before: [addDays(today, -(I.windowDays * 2 - 1)), addDays(today, -I.windowDays)] };
}
const inside = (d: string, [a, b]: [string, string]) => d >= a && d <= b;

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

/** 3.1: a trial's 5K equivalent, in seconds. */
export function fiveKEquivalent(km: number, time_s: number): number {
  return time_s * Math.pow(5 / km, I.riegel);
}

export interface TrialResult {
  trend: Trend;
  now: number;
  before: number;
}

/** 3.1: the latest trial or race (if in the last 4 weeks) against the one before it, as 5K equivalents. */
export function trialProgress(trials: { date: string; km: number; time_s: number }[], today: string): TrialResult | null {
  const all = [I.previousTrial, ...trials].sort((a, b) => a.date.localeCompare(b.date));
  const latest = all[all.length - 1];
  if (all.length < 2 || !inside(latest.date, windows(today).last)) return null;
  const now = fiveKEquivalent(latest.km, latest.time_s);
  const before = fiveKEquivalent(all[all.length - 2].km, all[all.length - 2].time_s);
  const pct = ((before - now) / before) * 100;
  return { trend: pct >= I.trialPct ? "improving" : pct < -I.trialPct ? "declining" : "flat", now, before };
}

/** 3.2: efficiency, metres per minute per heartbeat. 6:00/km at 150bpm is 1.11. */
export const efficiency = (pace: number, hr: number) => 60000 / pace / hr;

export interface EfResult {
  trend: Trend;
  now: number;
  before: number;
  /** Percentage change, positive is better. */
  pct: number;
}

/** 3.2: median efficiency of easy and long runs, last 4 weeks against the 4 before. */
export function easyEfficiency(runs: { date: string; pace: number; hr: number | null; minutes: number }[], today: string): EfResult | null {
  const w = windows(today);
  const ok = runs.filter((r) => r.hr !== null && r.minutes >= I.efMinMinutes && r.hr >= I.efHrLow && r.hr <= I.efHrHigh);
  const last = ok.filter((r) => inside(r.date, w.last)).map((r) => efficiency(r.pace, r.hr!));
  const before = ok.filter((r) => inside(r.date, w.before)).map((r) => efficiency(r.pace, r.hr!));
  if (!last.length || !before.length) return null;
  const now = median(last);
  const was = median(before);
  const pct = ((now - was) / was) * 100;
  return { trend: pct >= I.efPct ? "improving" : pct <= -I.efPct ? "declining" : "flat", now, before: was, pct };
}

export interface RepSession {
  date: string;
  rep_m: number;
  /** Mean work rep pace. */
  pace: number;
  /** Average heart rate over the reps. */
  hr: number | null;
  fade: number | null;
}

export interface IntervalResult {
  trend: Trend;
  now: RepSession;
  before: RepSession;
  /** True when the change is in heart rate at the same pace, not in pace. */
  byHr: boolean;
}

/** 3.3: the latest interval session (in the last 4 weeks) against the one before with the same rep distance. */
export function intervalQuality(sessions: RepSession[], today: string): IntervalResult | null {
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  const now = sorted[sorted.length - 1];
  if (!now || !inside(now.date, windows(today).last)) return null;
  const before = sorted.slice(0, -1).reverse().find((s) => s.rep_m === now.rep_m);
  if (!before) return null;
  const dPace = now.pace - before.pace; // negative is faster
  const dHr = now.hr !== null && before.hr !== null ? now.hr - before.hr : null;
  const dFade = now.fade !== null && before.fade !== null ? now.fade - before.fade : 0;
  if (dPace >= I.intervalPace || dFade >= I.intervalFadeWorse) return { trend: "declining", now, before, byHr: false };
  const fadeOk = dFade <= 0;
  if (fadeOk && dPace <= -I.intervalPace && (dHr === null || dHr <= 0)) return { trend: "improving", now, before, byHr: false };
  if (fadeOk && Math.abs(dPace) < I.intervalPace && dHr !== null && dHr <= -I.intervalHr) return { trend: "improving", now, before, byHr: true };
  return { trend: "flat", now, before, byHr: dHr !== null && Math.abs(dPace) < I.intervalPace };
}

export interface BlockSession {
  date: string;
  pace: number;
  hr: number;
}

export interface ThresholdResult {
  trend: Trend;
  now: BlockSession;
  before: BlockSession;
  /** True when it's pace at the same heart rate that changed, not heart rate at the same pace. */
  byPace: boolean;
}

/** 3.4: the latest threshold session (in the last 4 weeks) against an earlier one at the same pace, or the one before it. */
export function thresholdQuality(sessions: BlockSession[], today: string): ThresholdResult | null {
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  const now = sorted[sorted.length - 1];
  if (!now || !inside(now.date, windows(today).last)) return null;
  const earlier = sorted.slice(0, -1).reverse();
  const samePace = earlier.find((s) => Math.abs(s.pace - now.pace) <= I.thresholdSamePace);
  if (samePace) {
    const d = now.hr - samePace.hr;
    return { trend: d <= -I.thresholdHr ? "improving" : d >= I.thresholdHr ? "declining" : "flat", now, before: samePace, byPace: false };
  }
  const prev = earlier[0];
  if (!prev) return null;
  const faster = prev.pace - now.pace >= I.thresholdFasterPace && Math.abs(now.hr - prev.hr) <= I.thresholdHrWithin;
  return { trend: faster ? "improving" : "flat", now, before: prev, byPace: true };
}

export interface DriftResult {
  trend: Trend;
  now: number;
  before: number;
}

/** 3.5: average long-run drift, last 4 weeks against the 4 before. Lower is better. */
export function longRunDrift(runs: { date: string; drift: number }[], today: string): DriftResult | null {
  const w = windows(today);
  const last = runs.filter((r) => inside(r.date, w.last)).map((r) => r.drift);
  const before = runs.filter((r) => inside(r.date, w.before)).map((r) => r.drift);
  if (!last.length || !before.length) return null;
  const now = mean(last);
  const was = mean(before);
  const d = now - was;
  return { trend: d <= -I.driftBpm ? "improving" : d >= I.driftBpm ? "declining" : "flat", now, before: was };
}

/** 3.5, from laps: second-half average heart rate minus first-half, split by time. Null without heart rate. */
export function driftFromLaps(laps: { time_s: number; avg_hr: number | null }[]): number | null {
  if (laps.some((l) => l.avg_hr === null) || laps.length < 2) return null;
  const total = laps.reduce((s, l) => s + l.time_s, 0);
  const half = total / 2;
  let t = 0;
  const sums = [0, 0];
  for (const l of laps) {
    // A lap that straddles halfway is split between the two halves.
    const inFirst = Math.max(0, Math.min(l.time_s, half - t));
    sums[0] += inFirst * l.avg_hr!;
    sums[1] += (l.time_s - inFirst) * l.avg_hr!;
    t += l.time_s;
  }
  return Math.round(sums[1] / half - sums[0] / half);
}

/** 3.6: sessions done out of sessions due. */
export function adherence(done: number, due: number): "good" | "watch" | "poor" | null {
  if (!due) return null;
  const r = done / due;
  return r >= I.adherenceGood ? "good" : r >= I.adherenceWatch ? "watch" : "poor";
}

/** Weekly status from metrics 3.1 to 3.5 (nulls don't count). Before week 5 it's "settling". */
export function weeklyStatus(week: number, trends: (Trend | null)[]): Trend | "settling" {
  if (week < I.statusFromWeek) return "settling";
  const up = trends.filter((t) => t === "improving").length;
  const down = trends.filter((t) => t === "declining").length;
  if (down >= I.statusCount) return "declining";
  if (up >= I.statusCount && down === 0) return "improving";
  return "flat";
}
