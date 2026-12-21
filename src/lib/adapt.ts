// Rule 1.8, the weekly speed-up, applied to the plan: which Sunday reviews are due, what they decide,
// and the band each session ends up with. The rule itself is in src/rules/adaptation.ts.
// Nothing here is shown in the app: changes go in `adjustments` for the export.
import { offsetFor, shiftBand, speedup, type QualityRun, type SpeedChange, type SpeedType } from "@/rules/adaptation";
import { ADAPTATION } from "@/rules/rules.config";
import { pace } from "./format";
import { fitLaps } from "./garmin";
import { TOTAL_WEEKS, weekEnd, weekOf } from "./plan";
import { repCount, rx } from "./session";
import type { Activity, PlannedSession, Prescription } from "./types";

/** Which speed-up type a prescription belongs to, if any. The week 16 sharpener isn't scored, so it never changes. */
export function speedTypeOf(p: Prescription): SpeedType | null {
  if (p.type === "interval") return p.note === "sharpener" ? null : "interval";
  if (p.type === "threshold" || p.type === "tempo") return "threshold";
  return null;
}

/** Every completed quality run with laps from Garmin, judged against the band it was run at. */
export function qualityRuns(sessions: PlannedSession[], activities: Activity[]): QualityRun[] {
  const out: QualityRun[] = [];
  for (const s of sessions) {
    if (s.status !== "done") continue;
    const p = rx(s);
    const type = speedTypeOf(p);
    const a = activities.find((x) => x.planned_session_id === s.id && x.source === "garmin");
    if (!type || !a?.laps?.length || !p.band_s_per_km) continue;
    const fit = fitLaps(p, a.laps);
    const paces = fit.work.map((l) => l.avg_pace_s_per_km).filter((x): x is number => x !== null);
    if (!paces.length) continue;
    const tempo = p.type === "tempo";
    const share = tempo ? fit.work[0].time_s / 60 / (p.block_min ?? 1) : paces.length / repCount(p);
    out.push({ date: s.date, type, paces, lo: p.band_s_per_km[0], share, tempo });
  }
  return out;
}

/** Sunday reviews whose time has come (Sunday from 9pm), with the week each change would start from. */
export function reviewsDue(today: string, hour: number): { review_date: string; from_week: number }[] {
  const out: { review_date: string; from_week: number }[] = [];
  for (let w = 1; w <= TOTAL_WEEKS; w++) {
    const sunday = weekEnd(w);
    if (today < sunday || (today === sunday && hour < ADAPTATION.reviewHour)) break;
    // The coming week is never changed; when a review runs late, nor is the week Louise is in.
    const from = Math.max(w + 2, weekOf(today) + 1);
    if (from <= TOTAL_WEEKS) out.push({ review_date: sunday, from_week: from });
  }
  return out;
}

/** Runs every review that's due and returns the changes not yet in the log, oldest first. */
export function newChanges(sessions: PlannedSession[], activities: Activity[], logged: SpeedChange[], today: string, hour: number): SpeedChange[] {
  const runs = qualityRuns(sessions, activities);
  const all = [...logged];
  const fresh: SpeedChange[] = [];
  for (const r of reviewsDue(today, hour)) {
    for (const type of ["interval", "threshold"] as const) {
      if (all.some((c) => c.type === type && c.review_date === r.review_date)) continue;
      const c = speedup(type, runs, r.review_date, all, r.from_week);
      if (c) {
        all.push(c);
        fresh.push(c);
      }
    }
  }
  return fresh;
}

/** The prescription a plan session should run at, given every change. Null means as planned. */
export function adjustedFor(s: PlannedSession, changes: SpeedChange[]): Prescription | null {
  const type = speedTypeOf(s.prescription);
  if (s.source !== "plan" || !type || !s.prescription.band_s_per_km) return s.adjusted ?? null;
  const band = shiftBand(s.prescription.band_s_per_km, type, offsetFor(type, s.week, changes));
  if (band[0] === s.prescription.band_s_per_km[0]) return null;
  return { ...s.prescription, band_s_per_km: band };
}

/** The sessions whose band should change: only from next week on, never this week. */
export function sessionsToAdjust(sessions: PlannedSession[], changes: SpeedChange[], today: string): { id: string; adjusted: Prescription | null }[] {
  const thisWeek = weekOf(today);
  return sessions
    .filter((s) => s.week > thisWeek && s.status === "planned")
    .map((s) => ({ s, adjusted: adjustedFor(s, changes) }))
    .filter(({ s, adjusted }) => JSON.stringify(adjusted) !== JSON.stringify(s.adjusted ?? null))
    .map(({ s, adjusted }) => ({ id: s.id, adjusted }));
}

/** A line for the adjustments log, e.g. "Intervals 3secs/km faster from week 5: 4:15 and 4:16/km against 4:25." */
export function summaryOf(c: SpeedChange): string {
  const what = c.type === "interval" ? "Intervals" : "Threshold and tempo";
  const ran = c.runs.map((r) => pace(r.mean_s_per_km)).join(" and ");
  const against = [...new Set(c.runs.map((r) => pace(r.band_lo)))].join(" and ");
  return `${what} ${c.shift_s_per_km}secs/km faster from week ${c.from_week}: the last two averaged ${ran}/km against ${against}/km.`;
}
