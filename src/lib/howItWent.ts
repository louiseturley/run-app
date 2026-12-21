// "How it went" on a completed workout: a short headline and a sentence or two, from the section 2 verdicts.
// Only for runs from Garmin; a run typed in by hand keeps its own "Entered by you" box.
import { driftOf, judgeEasy, judgeLong, judgeRepSession, judgeTempo, judgeTrial, type EasyReason, type RepResult, type Verdict } from "@/rules/judging";
import { driftFromLaps } from "@/rules/improvement";
import { JUDGING } from "@/rules/rules.config";
import { band, clock, km, pace, word } from "./format";
import { fitLaps, joinLaps } from "./garmin";
import { repCount, rx } from "./session";
import type { Activity, PlannedSession } from "./types";

export interface HowItWent {
  /** Null when the session isn't scored (race day, the week 16 sharpener). */
  verdict: Verdict | null;
  headline: string;
  detail: string;
  /** A few words for the Home "Complete" row, e.g. "blocks on target" or "4 of 5 reps on target". Empty when not scored. */
  short: string;
  /** One per work rep found, in order, for the pills on the step rows. */
  reps: RepResult[];
}

const HEADLINE: Record<Verdict, string> = { on_target: "On target.", slightly_off: "Slightly off.", miss: "Off target." };

/** "4:24 to 4:29/km", or "5:01 and 5:03/km" for two. */
function paceSpread(paces: number[]): string {
  if (paces.length === 2) return `${pace(paces[0])} and ${pace(paces[1])}/km`;
  const lo = Math.min(...paces);
  const hi = Math.max(...paces);
  return lo === hi ? `${pace(lo)}/km` : `${pace(lo)} to ${pace(hi)}/km`;
}

function fadeNote(fade: number | null, what: string, count: number): string | null {
  if (fade === null || count < 3) return null;
  if (fade <= 0) return "No fade: you finished as strong as you started.";
  if (fade <= JUDGING.fadeFine) return "Barely any fade, which is what you want.";
  if (fade <= JUDGING.fadeCaution) return `The last ${what} faded by ${fade}secs/km. Worth watching next time.`;
  return `The last ${what} faded by ${fade}secs/km, a sign it was too hard.`;
}

function easyNotes(reasons: EasyReason[], hr: number | null, p: number, mins: number, planned: number, drift: number | null, long: boolean): string[] {
  const L = long ? JUDGING.long : JUDGING.easy;
  const notes: string[] = [];
  if (reasons.includes("hr_high") && hr !== null) notes.push(`Heart rate averaged ${hr}, above ${L.hrOnTarget} for an ${long ? "easy long run" : "easy run"}.`);
  if (reasons.includes("too_quick")) notes.push(`${pace(p)}/km is quicker than planned: easy should be ${pace(L.onTargetSlowerThan)} or slower.`);
  if (reasons.includes("short")) notes.push(`${mins}min of the ${planned}min planned.`);
  if (reasons.includes("drift") && drift !== null) notes.push(`Heart rate drifted up ${drift}bpm from the first half to the second.`);
  return notes;
}

const SHORT: Record<Verdict, string> = { on_target: "on target", slightly_off: "slightly off", miss: "off target" };

export function howItWent(s: PlannedSession, a: Activity, hrTrace: number[] | null = null): HowItWent | null {
  const r = judged(s, a, hrTrace);
  if (!r) return null;
  if (r.short !== undefined) return r as HowItWent;
  return { ...r, short: r.verdict ? SHORT[r.verdict] : "" };
}

function judged(s: PlannedSession, a: Activity, hrTrace: number[] | null): (Omit<HowItWent, "short"> & { short?: string }) | null {
  if (a.source !== "garmin") return null;
  const p = rx(s);
  const fit = fitLaps(p, a.laps);
  const paces = fit.work.map((l) => l.avg_pace_s_per_km).filter((x): x is number => x !== null);
  const mins = a.time_s ? Math.round(a.time_s / 60) : 0;

  switch (p.type) {
    case "interval":
    case "threshold":
    case "goal_pace": {
      const what = p.type === "interval" ? "rep" : "block";
      const n = repCount(p);
      if (p.note === "sharpener") {
        return { verdict: null, headline: "Done.", detail: "A sharpener for race day, so it isn’t scored.", reps: [] };
      }
      if (!paces.length) {
        return { verdict: null, headline: "Done, without splits.", detail: `Your watch didn’t split the ${what}s, so they can’t be checked.`, reps: [] };
      }
      const goal = p.type === "goal_pace";
      const [lo, hi] = goal ? [p.goal_s_per_km!, p.goal_s_per_km!] : p.band_s_per_km!;
      const work = joinLaps([...fit.work, ...fit.rec]);
      const r = judgeRepSession({ paces, planned: n, lo, hi, goalPace: goal, threshold: p.type === "threshold", workHr: work?.avg_hr ?? null });
      const whats = `${what}${n === 1 ? "" : "s"}`;
      const headline =
        r.completed < n
          ? `${word(r.completed)} of ${n} ${whats} run, ${r.onTarget} on target.`
          : r.onTarget === n
            ? n === 2
              ? `Both ${whats} on target.`
              : `All ${n} ${whats} on target.`
            : `${r.onTarget} of ${n} ${whats} on target.`;
      const target = goal ? pace(lo) : band([lo, hi]);
      const notes: string[] = [];
      const off = r.reps.map((rep, i) => ({ rep, i })).filter(({ rep }) => rep.verdict !== "on_target");
      if (!off.length) notes.push(`${paceSpread(paces)}, against ${target}.`);
      for (const { rep, i } of off.slice(0, 2)) {
        const name = `${what[0].toUpperCase()}${what.slice(1)} ${i + 1}`;
        if (rep.tooFast) notes.push(`${name} was ${pace(rep.pace)}/km, quicker than ${target}${rep.overcooked ? ". Ease off a touch: going too fast costs you later" : ""}.`);
        else notes.push(`${name} slipped to ${pace(rep.pace)}/km, ${rep.verdict === "miss" ? "well" : "just"} outside ${target}.`);
      }
      if (r.hrCapped && work?.avg_hr) notes.push(`Heart rate averaged ${work.avg_hr}, above ${JUDGING.thresholdHrCap}, so it counts as slightly off.`);
      const fade = fadeNote(r.fade, what, r.completed);
      if (fade) notes.push(fade);
      const short =
        r.completed < n ? `${r.completed} of ${n} ${whats}, ${r.onTarget} on target` : r.onTarget === n ? `${whats} on target` : `${r.onTarget} of ${n} ${whats} on target`;
      return { verdict: r.verdict, headline, detail: notes.slice(0, 2).join(" "), short, reps: r.reps };
    }
    case "tempo": {
      const block = fit.work[0];
      if (!block?.avg_pace_s_per_km) return { verdict: null, headline: "Done, without splits.", detail: "Your watch didn’t split the tempo block, so it can’t be checked.", reps: [] };
      const r = judgeTempo({ pace: block.avg_pace_s_per_km, lo: p.band_s_per_km![0], hi: p.band_s_per_km![1], minutes: block.time_s / 60, plannedMinutes: p.block_min! });
      return {
        verdict: r.verdict,
        headline: HEADLINE[r.verdict],
        detail: `${pace(block.avg_pace_s_per_km)}/km for ${clock(block.time_s)}, against ${band(p.band_s_per_km!)}.`,
        reps: [r.rep],
      };
    }
    case "time_trial": {
      const t = fit.work[0];
      const measuredKm = t ? t.distance_m / 1000 : (a.distance_km ?? 0);
      const time = t ? t.time_s : (a.time_s ?? 0);
      const r = judgeTrial(p.distance_km!, measuredKm, time);
      if (!r) return { verdict: null, headline: `${km(measuredKm)}km in ${clock(time)}.`, detail: `Not close enough to ${p.distance_km}km to count as a checkpoint.`, reps: [] };
      const limits = JUDGING.trials[p.distance_km!];
      const detail = r.beat
        ? `Under ${clock(limits.beat)}: a big step forward.`
        : r.verdict === "on_target"
          ? `Inside the ${clock(limits.onTarget)} checkpoint.`
          : `Outside the ${clock(limits.onTarget)} checkpoint${r.verdict === "slightly_off" ? ", but only just" : ""}.`;
      return { verdict: r.verdict, headline: `${clock(r.time_s)} for ${p.distance_km}km.`, detail, reps: [] };
    }
    case "race":
      return { verdict: null, headline: a.time_s ? `${clock(a.time_s)} for 5km.` : "Race done.", detail: "Race day isn’t scored. Well run.", reps: [] };
    case "long":
    case "easy":
    default: {
      if (!a.avg_pace_s_per_km || !mins) return null;
      const planned = p.minutes ?? mins;
      const long = p.type === "long";
      const drift = !long ? null : hrTrace ? driftOf(hrTrace) : a.laps?.length ? driftFromLaps(a.laps) : null;
      const r = long
        ? judgeLong({ pace: a.avg_pace_s_per_km, hr: a.avg_hr, minutes: mins, plannedMinutes: planned, drift })
        : judgeEasy({ pace: a.avg_pace_s_per_km, hr: a.avg_hr, minutes: mins, plannedMinutes: planned });
      const notes = easyNotes(r.reasons, a.avg_hr, a.avg_pace_s_per_km, mins, planned, drift, long);
      const detail = notes.length
        ? notes.slice(0, 2).join(" ")
        : `${pace(a.avg_pace_s_per_km)}/km${a.avg_hr ? ` at an average ${a.avg_hr}bpm` : ""}, easy as planned.`;
      return { verdict: r.verdict, headline: HEADLINE[r.verdict], detail, reps: [] };
    }
  }
}
