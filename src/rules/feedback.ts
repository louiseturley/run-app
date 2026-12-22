// Section 2 of docs/rules.md, "What the feedback says": how the reps were paced and how hard the heart shows they were.
// Pure functions; every number is in rules.config.ts. The wording is in src/lib/howItWent.ts.
// Paces are seconds per km, heart rates bpm.
import { FEEDBACK as F, JUDGING as J } from "./rules.config";

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
/** The start of a session: the first rep of two, or the first two averaged when there are more. */
const startOf = (v: number[]) => (v.length > 2 ? mean(v.slice(0, 2)) : v[0]);
const riseOf = (v: number[]) => Math.round(v[v.length - 1] - startOf(v));

export type PacingShape = "steady" | "faded" | "sped_up" | "uneven";

export interface Pacing {
  shape: PacingShape;
  /** The last rep against the start, in s/km. Positive means slower. */
  change: number;
}

/** Null with fewer than two reps. */
export function pacingOf(paces: number[]): Pacing | null {
  if (paces.length < 2) return null;
  const change = riseOf(paces);
  if (change > F.steadyWithin) return { shape: "faded", change };
  if (change < -F.steadyWithin) return { shape: "sped_up", change };
  return { shape: Math.max(...paces) - Math.min(...paces) > F.unevenSpread ? "uneven" : "steady", change };
}

export interface Effort {
  /** Average over the reps, weighted by time. */
  avg: number;
  /** Heart rate at the start (as in pacing) and in the last rep. */
  from: number;
  to: number;
  rise: number;
  /** over: above the threshold limit. climbed: rose a lot without the pace getting faster. */
  strain: "over" | "climbed" | null;
  /** The rise across the reps is no more than hard running normally brings. */
  normalRise: boolean;
  /** Threshold only: well below the limit. */
  comfortable: boolean;
}

/**
 * How hard the reps were, or null when heart rate can't be trusted: a rep without it, a reading that can't be right,
 * reps lower than the warm up, or reps so short that a wrist sensor hasn't caught up. Reps are only compared with each other
 * (the sensor is equally late in each) or, for threshold blocks, with the limit in section 2.
 */
export function effortOf(reps: { time_s: number; avg_hr: number | null; max_hr: number | null }[], warmUpHr: number | null, pacing: Pacing | null, threshold: boolean): Effort | null {
  if (!pacing || !reps.length) return null;
  const hrs = reps.map((r) => r.avg_hr);
  if (!hrs.every((h): h is number => h !== null && h >= F.hrLowest)) return null;
  if (reps.some((r, i) => r.time_s < F.hrMinRepSecs || Math.max(r.max_hr ?? 0, hrs[i]!) > F.hrSensorError)) return null;
  if (warmUpHr !== null && Math.min(...hrs) <= warmUpHr) return null;
  const time = reps.reduce((t, r) => t + r.time_s, 0);
  const avg = Math.round(reps.reduce((t, r) => t + r.avg_hr! * r.time_s, 0) / time);
  const rise = riseOf(hrs);
  const strain = threshold && avg > J.thresholdHrCap ? "over" : rise >= F.hrClimb && pacing.shape !== "sped_up" ? "climbed" : null;
  return {
    avg,
    from: Math.round(startOf(hrs)),
    to: hrs[hrs.length - 1],
    rise,
    strain,
    normalRise: rise <= F.hrNormalRise,
    comfortable: threshold && avg <= J.thresholdHrCap - F.hrComfortableUnder,
  };
}

/** The one reason to suggest a change next time, or null when there isn't a real one. */
export type Reason = "too_fast_and_faded" | "too_hard" | "missed_most" | "faded";

export function reasonToChange(opts: {
  paces: number[];
  onTarget: number;
  lo: number;
  pacing: Pacing | null;
  effort: Effort | null;
  threshold: boolean;
}): Reason | null {
  const { paces, pacing, effort } = opts;
  if (!paces.length) return null;
  const faded = pacing?.shape === "faded" ? pacing.change : 0;
  if (faded > J.fadeFine && startOf(paces) < opts.lo - J.repFastSlack) return "too_fast_and_faded";
  if (opts.threshold && (effort?.strain === "over" || (effort?.strain === "climbed" && mean(paces) <= opts.lo - F.wellOver))) return "too_hard";
  if (faded > J.fadeCaution) return "faded";
  if (opts.onTarget / paces.length < J.session.missShareBelow) return "missed_most";
  return null;
}
