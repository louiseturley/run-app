// Rules 1.8 (the weekly speed-up) and 1.23 (the week 6 time trial) applied to the plan: which reviews are due,
// what they decide, and the prescription each session ends up with. The rules are in src/rules/adaptation.ts.
// Nothing here is shown in the app: changes go in `adjustments` for the export.
import { offsetFor, shiftBand, speedup, splitOf, week6Trial, type QualityRun, type SpeedChange, type SpeedType, type TrialChange } from "@/rules/adaptation";
import { judgeTrial } from "@/rules/judging";
import { ADAPTATION } from "@/rules/rules.config";
import { pace } from "./format";
import { fitLaps } from "./garmin";
import { seedSessions, TOTAL_WEEKS, weekEnd, weekOf } from "./plan";
import { repCount, rx } from "./session";
import type { Activity, Lap, PlannedSession, Prescription } from "./types";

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
export function newChanges(sessions: PlannedSession[], activities: Activity[], logged: SpeedChange[], today: string, hour: number, trial: TrialChange | null = null): SpeedChange[] {
  const quick = trial?.outcome === "faster" ? ADAPTATION.trialShift : 0;
  const runs = qualityRuns(sessions, activities);
  const all = [...logged];
  const fresh: SpeedChange[] = [];
  for (const r of reviewsDue(today, hour)) {
    for (const type of ["interval", "threshold"] as const) {
      if (all.some((c) => c.type === type && c.review_date === r.review_date)) continue;
      const c = speedup(type, runs, r.review_date, all, r.from_week, quick);
      if (c) {
        all.push(c);
        fresh.push(c);
      }
    }
  }
  return fresh;
}

const PLANNED = new Map(seedSessions().map((s) => [s.id, s.prescription]));

/** The prescription a plan session should run at, given every change. Null means as planned. */
export function adjustedFor(s: PlannedSession, changes: SpeedChange[], trial: TrialChange | null = null): Prescription | null {
  if (s.source !== "plan") return s.adjusted ?? null;
  let p: Prescription = s.prescription;
  const outcome = trial?.outcome;
  // 1.23, slow with no cause: weeks 7 and 8 repeat 5 and 6 (week 8 retests), and weeks 8 and 12 are dropped to fit.
  const from = outcome === "slow" ? ADAPTATION.trialSlowWeeks[s.week] : undefined;
  if (from) p = PLANNED.get(`w${String(from).padStart(2, "0")}-${s.slot}`) ?? p;
  // 1.23, 15:01 to 15:12: week 7 is a little lighter.
  if (outcome === "hold" && s.week === 7) {
    if (p.type === "interval" && p.reps === 6) p = { ...p, reps: 5 };
    if (p.type === "tempo" && p.block_min === 25) p = { ...p, block_min: 20 };
  }
  const type = speedTypeOf(p);
  if (type && p.band_s_per_km) {
    const quick = outcome === "faster" && s.week >= 7 ? ADAPTATION.trialShift : 0;
    const slow = outcome === "slow" && (s.week === 7 || s.week === 8) ? ADAPTATION.trialShift : 0;
    const offset = offsetFor(type, s.week, changes, quick) - slow;
    if (offset) p = { ...p, band_s_per_km: shiftBand(p.band_s_per_km, type, offset) };
  }
  return JSON.stringify(p) === JSON.stringify(s.prescription) ? null : p;
}

/** The trial's time (scaled to 3.22km) and its split, from the laps. Also finds a trial the watch auto-lapped every km. */
export function trialReading(p: Prescription, laps: Lap[] | null): { time_s: number; split: number | null } | null {
  if (!laps?.length || !p.distance_km) return null;
  const target = p.distance_km * 1000;
  // Kept as separate laps when Auto Lap cut the trial at each km, so the split can be worked out.
  let parts: Lap[] = fitLaps(p, laps).parts[0] ?? [];
  if (!parts.length) {
    // Consecutive quick laps that add up to the trial distance.
    for (let i = 0; i < laps.length && !parts.length; i++) {
      let d = 0;
      for (let j = i; j < laps.length; j++) {
        const l = laps[j];
        if (l.avg_pace_s_per_km === null || l.avg_pace_s_per_km > 330) break;
        d += l.distance_m;
        if (Math.abs(d - target) / target <= 0.03) {
          parts = laps.slice(i, j + 1);
          break;
        }
        if (d > target) break;
      }
    }
  }
  if (!parts.length) return null;
  const km = parts.reduce((d, l) => d + l.distance_m, 0) / 1000;
  const r = judgeTrial(p.distance_km, km, parts.reduce((t, l) => t + l.time_s, 0));
  return r ? { time_s: r.time_s, split: splitOf(parts) } : null;
}

/** Rule 1.23, once the week 6 trial is logged from Garmin. Null until then, or if it was already decided. */
export function newTrialChange(sessions: PlannedSession[], activities: Activity[], logged: TrialChange | null): TrialChange | null {
  if (logged) return null;
  const s = sessions.find((x) => x.id === "w06-quality_b" && x.status === "done");
  const a = s && activities.find((x) => x.planned_session_id === s.id && x.source === "garmin");
  if (!s || !a || s.prescription.type !== "time_trial") return null;
  const r = trialReading(s.prescription, a.laps);
  if (!r) return null;
  return { outcome: week6Trial(r.time_s, r.split), time_s: r.time_s, split_s_per_km: r.split, date: s.date };
}

/** A line for the adjustments log about the week 6 trial. */
export function trialSummary(t: TrialChange): string {
  const time = `${Math.floor(t.time_s / 60)}:${String(t.time_s % 60).padStart(2, "0")}`;
  const split = t.split_s_per_km === null ? "" : `, second half ${t.split_s_per_km}secs/km ${t.split_s_per_km >= 0 ? "slower" : "faster"}`;
  switch (t.outcome) {
    case "faster":
      return `Week 6 time trial ${time}: interval and threshold paces 3secs/km faster from week 7.`;
    case "no_change":
      return `Week 6 time trial ${time}: no change.`;
    case "hold":
      return `Week 6 time trial ${time}: week 7 lighter (5×1000m, 20min tempo).`;
    case "slow_with_cause":
      return `Week 6 time trial ${time}${split}: slow, but the fade explains it, so no change.`;
    case "slow":
      return `Week 6 time trial ${time}${split}: weeks 7 and 8 repeat weeks 5 and 6 (with a second trial) at paces 3secs/km slower; weeks 8 and 12 are dropped to fit.`;
  }
}

/** The sessions whose band should change: only from next week on, never this week. */
export function sessionsToAdjust(sessions: PlannedSession[], changes: SpeedChange[], today: string, trial: TrialChange | null = null): { id: string; adjusted: Prescription | null }[] {
  const thisWeek = weekOf(today);
  return sessions
    .filter((s) => s.week > thisWeek && s.status === "planned")
    .map((s) => ({ s, adjusted: adjustedFor(s, changes, trial) }))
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
