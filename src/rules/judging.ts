// Section 2 of docs/rules.md: judging each session. Pure functions; every number is in rules.config.ts.
// Paces are seconds per km. Warm-up and cool-down are never scored.
import { JUDGING as J } from "./rules.config";

export type Verdict = "on_target" | "slightly_off" | "miss";

export interface RepResult {
  pace: number;
  verdict: Verdict;
  /** Faster than the window: slightly_off, not a miss. */
  tooFast: boolean;
  /** Faster than lo - 5 (rule 1.14). */
  overcooked: boolean;
}

/** One work rep against its band (lo is the fast end, hi the slow end). Goal pace widens the slow side to 3. */
export function judgeRep(pace: number, lo: number, hi: number, slowSlack: number = J.repSlowSlack): RepResult {
  const fastest = lo - J.repFastSlack;
  const slowest = hi + slowSlack;
  if (pace < fastest) return { pace, verdict: "slightly_off", tooFast: true, overcooked: pace < lo - J.overcookedBelow };
  if (pace <= slowest) return { pace, verdict: "on_target", tooFast: false, overcooked: false };
  return { pace, verdict: pace - slowest <= J.repSlightlyOffBeyond ? "slightly_off" : "miss", tooFast: false, overcooked: false };
}

/** Last rep pace minus the average of the first two (positive means slowing). Null with fewer than 2 reps. */
export function fadeOf(paces: number[]): number | null {
  if (paces.length < 2) return null;
  return Math.round(paces[paces.length - 1] - (paces[0] + paces[1]) / 2);
}

export interface RepSessionResult {
  verdict: Verdict;
  reps: RepResult[];
  fade: number | null;
  completed: number;
  planned: number;
  onTarget: number;
  /** True when a threshold session's verdict was capped by heart rate. */
  hrCapped: boolean;
}

/** Intervals, threshold blocks and goal-pace blocks. */
export function judgeRepSession(opts: {
  paces: number[];
  planned: number;
  lo: number;
  hi: number;
  goalPace?: boolean;
  /** Average heart rate over the reps and jogs, for the threshold cap. */
  workHr?: number | null;
  threshold?: boolean;
}): RepSessionResult {
  const { paces, planned, lo, hi } = opts;
  const reps = paces.map((p) => judgeRep(p, lo, hi, opts.goalPace ? J.goalPaceSlack : J.repSlowSlack));
  const completed = reps.length;
  const onTarget = reps.filter((r) => r.verdict === "on_target").length;
  const misses = reps.filter((r) => r.verdict === "miss").length;
  const fade = fadeOf(paces);
  const f = fade ?? 0;
  const c = planned ? completed / planned : 0;
  const share = completed ? onTarget / completed : 0;
  const S = J.session;

  let verdict: Verdict;
  if (c < S.missCompletedBelow || share < S.missShareBelow || misses >= S.missRepCount || f > S.missFadeOver) verdict = "miss";
  else if (c >= S.onTargetCompleted && share >= S.onTargetShare && misses === 0 && f <= S.onTargetMaxFade) verdict = "on_target";
  else verdict = "slightly_off";

  let hrCapped = false;
  if (opts.threshold && verdict === "on_target" && opts.workHr != null && opts.workHr > J.thresholdHrCap) {
    verdict = "slightly_off";
    hrCapped = true;
  }
  return { verdict, reps, fade, completed, planned, onTarget, hrCapped };
}

/** Tempo: one continuous block. Needs 90% of the planned minutes for on_target; under 75% is a miss. */
export function judgeTempo(opts: { pace: number; lo: number; hi: number; minutes: number; plannedMinutes: number }): { verdict: Verdict; rep: RepResult } {
  const rep = judgeRep(opts.pace, opts.lo, opts.hi);
  const share = opts.minutes / opts.plannedMinutes;
  if (share < J.tempoMinutesMiss) return { verdict: "miss", rep };
  if (rep.verdict === "on_target" && share < J.tempoMinutesOnTarget) return { verdict: "slightly_off", rep };
  return { verdict: rep.verdict, rep };
}

export type EasyReason = "hr_high" | "too_quick" | "short" | "drift";

/** Easy runs. Heart rate is skipped when the run has none (typed in by hand). */
export function judgeEasy(opts: { pace: number; hr: number | null; minutes: number; plannedMinutes: number }): { verdict: Verdict; reasons: EasyReason[] } {
  const E = J.easy;
  const share = opts.minutes / opts.plannedMinutes;
  const reasons: EasyReason[] = [];
  if (opts.hr !== null && opts.hr > E.hrOnTarget) reasons.push("hr_high");
  if (opts.pace < E.onTargetSlowerThan) reasons.push("too_quick");
  if (share < E.minutesOnTarget) reasons.push("short");
  const miss = (opts.hr !== null && opts.hr >= E.hrMissFrom) || opts.pace < E.slightlyOffFrom || share < E.minutesMiss;
  return { verdict: miss ? "miss" : reasons.length ? "slightly_off" : "on_target", reasons };
}

/** Long runs. Drift is second-half avg HR minus first-half; skipped when there's no heart rate trace. */
export function judgeLong(opts: { pace: number; hr: number | null; minutes: number; plannedMinutes: number; drift: number | null }): {
  verdict: Verdict;
  reasons: EasyReason[];
} {
  const L = J.long;
  const share = opts.minutes / opts.plannedMinutes;
  const reasons: EasyReason[] = [];
  if (opts.hr !== null && opts.hr > L.hrOnTarget) reasons.push("hr_high");
  if (opts.pace < L.onTargetSlowerThan) reasons.push("too_quick");
  if (share < L.minutesOnTarget) reasons.push("short");
  if (opts.drift !== null && opts.drift > L.driftOnTarget) reasons.push("drift");
  const miss =
    share < L.minutesMiss || opts.pace < L.slightlyOffFrom || (opts.hr !== null && opts.hr > L.hrMissOver) || (opts.drift !== null && opts.drift > L.driftMissOver);
  return { verdict: miss ? "miss" : reasons.length ? "slightly_off" : "on_target", reasons };
}

/**
 * Time trials. A measured distance within 3% of the target is scaled to it; otherwise the trial isn't a benchmark (null).
 * beat is true when it's under the "beat" time.
 */
export function judgeTrial(targetKm: number, measuredKm: number, time_s: number): { verdict: Verdict; time_s: number; beat: boolean } | null {
  if (Math.abs(measuredKm - targetKm) / targetKm > J.trialDistanceTolerance) return null;
  const t = Math.round((time_s * targetKm) / measuredKm);
  const limits = J.trials[targetKm];
  if (!limits) return null;
  if (t <= limits.onTarget) return { verdict: "on_target", time_s: t, beat: t <= limits.beat };
  return { verdict: t <= limits.slightlyOff ? "slightly_off" : "miss", time_s: t, beat: false };
}

/** Second-half average heart rate minus first-half, from a heart rate trace. */
export function driftOf(hr: number[]): number | null {
  const v = hr.filter((x) => x > 0);
  if (v.length < 20) return null;
  const half = Math.floor(v.length / 2);
  const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  return Math.round(avg(v.slice(half)) - avg(v.slice(0, half)));
}
