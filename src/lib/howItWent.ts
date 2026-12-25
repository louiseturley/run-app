// "How it went" on a completed workout: a title saying what happened ("Strong finish"), then a few short sentences: how
// many reps were on target, how it was paced, how hard it was (only when heart rate is good enough), and what it means for next time.
// Only for runs from Garmin; a run typed in by hand keeps its own "Entered by you" box.
import { driftOf, judgeEasy, judgeLong, judgeRepSession, judgeTempo, judgeTrial, type EasyReason, type RepResult, type Verdict } from "@/rules/judging";
import { driftFromLaps } from "@/rules/improvement";
import { effortOf, pacingOf, reasonToChange, type Effort, type Pacing, type Reason } from "@/rules/feedback";
import { splitOf } from "@/rules/adaptation";
import { ADAPTATION, FEEDBACK, JUDGING } from "@/rules/rules.config";
import { trialReading } from "./adapt";
import { daysBetween, formatDay, mondayOf } from "./dates";
import { band, clock, km, pace, word } from "./format";
import { fitLaps, joinLaps } from "./garmin";
import { headline, repCount, rx } from "./session";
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

/** Every title, picked by Louise on 26 Dec 2026 in place of "On target" and "Off target". Time trials and the race use the time. */
const TITLE = {
  steady: "Steady all the way",
  strongFinish: "Strong finish",
  faded: "Faded late",
  uneven: "Up and down",
  onPace: "Right on pace",
  justOff: "Just off the pace",
  tough: "Tough one today",
  tooHard: "Harder than planned",
  short: "Shorter than planned",
  noSplits: "Done, without splits",
  easy: "Nice and easy",
  long: "Strong and steady",
  tooQuick: "Quicker than easy",
  hrHigh: "Harder than easy",
  drift: "Heart rate crept up",
} as const;

/** The title for reps and blocks. The order matches pacingLine, so the title and the first sentence agree. */
function repTitle(r: { completed: number; planned: number; onTarget: number }, pacing: Pacing | null, change: Reason | null, what: string): string {
  const off = r.completed - r.onTarget;
  if (r.completed < r.planned) return `Some ${what}s missing`;
  if (r.onTarget / r.completed < JUDGING.session.missShareBelow) return TITLE.tough;
  if (pacing?.shape === "faded") return TITLE.faded;
  if (off) return `${word(off)} slow ${what}${off === 1 ? "" : "s"}`;
  if (change === "too_hard") return TITLE.tooHard;
  if (pacing?.shape === "sped_up") return TITLE.strongFinish;
  if (pacing?.shape === "uneven") return TITLE.uneven;
  return pacing ? TITLE.steady : TITLE.onPace;
}

/** The title for easy and long runs: the first thing that wasn't easy, or that it was. */
function easyTitle(reasons: EasyReason[], long: boolean): string {
  if (reasons.includes("too_quick")) return TITLE.tooQuick;
  if (reasons.includes("hr_high")) return TITLE.hrHigh;
  if (reasons.includes("drift")) return TITLE.drift;
  if (reasons.includes("short")) return TITLE.short;
  return long ? TITLE.long : TITLE.easy;
}

/** "4:24 to 4:29/km", or "5:01 and 5:03/km" for two. */
function paceSpread(paces: number[]): string {
  const lo = Math.min(...paces);
  const hi = Math.max(...paces);
  if (lo === hi) return `${pace(lo)}/km`;
  return paces.length === 2 ? `${pace(paces[0])} and ${pace(paces[1])}/km` : `${pace(lo)} to ${pace(hi)}/km`;
}

/** How the reps were paced, naming any that slipped. */
function pacingLine(paces: number[], reps: RepResult[], pacing: Pacing | null, what: string, lo: number, target: string, strained: boolean): string {
  const What = `${what[0].toUpperCase()}${what.slice(1)}`;
  const last = paces[paces.length - 1];
  const off = reps.map((rep, i) => ({ rep, i })).filter(({ rep }) => rep.verdict !== "on_target");
  if (!pacing) return off.length ? `It was ${pace(last)}/km, slower than ${target}.` : `It was ${pace(last)}/km, against ${target}.`;
  const two = paces.length === 2;
  if (pacing.shape === "faded")
    return two
      ? `You slowed in the second ${what}: ${pace(paces[0])}, then ${pace(last)}/km.`
      : `You slowed towards the end: the last ${what} was ${pace(last)}/km, ${pacing.change}secs/km slower than the first two.`;
  if (off.length === 1) return `${What} ${off[0].i + 1} slipped to ${pace(off[0].rep.pace)}/km, ${off[0].rep.verdict === "miss" ? "well" : "just"} outside ${target}.`;
  if (off.length && off.length < reps.length) return `${word(off.length)} ${what}s were slower than ${target}, the slowest at ${pace(Math.max(...paces))}/km.`;
  if (pacing.shape === "sped_up") {
    const how = strained || off.length ? "You finished faster than you started" : "You had enough left to finish faster";
    return two ? `${how}: ${pace(paces[0])}, then ${pace(last)}/km.` : `${how}, with a last ${what} of ${pace(last)}/km.`;
  }
  const beside = off.length ? `, slower than ${target}` : Math.max(...paces) < lo - JUDGING.repFastSlack ? `, quicker than ${target}` : "";
  return pacing.shape === "steady" ? `You kept a steady pace, ${paceSpread(paces)}${beside}.` : `Your pace moved around, from ${paceSpread(paces)}${beside}.`;
}

/** What heart rate says about how hard it was. Null when it says nothing clear. */
function effortLine(e: Effort | null, what: string, count: number, pacing: Pacing | null): string | null {
  if (!e) return null;
  const across = count === 2 ? `from the first ${what} to the second` : `across the ${what}s`;
  if (e.strain === "over") return `Heart rate averaged ${e.avg} over the ${what}s, above the ${JUDGING.thresholdHrCap} limit for threshold.`;
  if (e.strain === "climbed") return `Heart rate climbed from ${e.from} to ${e.to} ${across} ${pacing?.shape === "faded" ? "even as you slowed" : "without you going faster"}, so it was getting harder.`;
  if (e.comfortable) return `Heart rate averaged ${e.avg} over the ${what}s, comfortably under the ${JUDGING.thresholdHrCap} limit.`;
  if (e.normalRise && e.rise > 0 && pacing?.shape === "steady") return `Heart rate went from ${e.from} to ${e.to} ${across}, a normal rise for hard running.`;
  return null;
}

function changeLine(r: Reason, what: string, lo: number, hi: number): string {
  switch (r) {
    case "too_fast_and_faded":
      return `Next time, start nearer ${pace(lo)} so there’s more left for the last ${what}.`;
    case "too_hard":
      return "Next time, ease back a little so it stays comfortably hard.";
    case "faded":
      return "Next time, start a little easier so you can hold it to the end.";
    case "missed_most":
      // Goal pace has one pace, not a range.
      return lo === hi ? `Next time, settle in at ${pace(hi)} first.` : `Next time, settle in at ${pace(hi)}, the slower end of the target, and build from there.`;
  }
}

/** The next planned session of the same type after this one. The race-week sharpener doesn't count. */
function nextLike(s: PlannedSession, sessions: PlannedSession[]): PlannedSession | null {
  if (s.source !== "plan") return null;
  const type = rx(s).type;
  return (
    sessions
      .filter((x) => x.id !== s.id && x.source === "plan" && x.status !== "skipped" && x.date > s.date && rx(x).type === type && rx(x).note !== "sharpener")
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
  );
}

const NAME: Partial<Record<PlannedSession["prescription"]["type"], string>> = {
  interval: "intervals",
  threshold: "threshold",
  goal_pace: "goal pace",
  tempo: "tempo",
  time_trial: "time trial",
  easy: "easy run",
  long: "long run",
};

/** "Aim for the same pace next week, when there are three blocks." Null when there's no session like it left. */
function nextLine(s: PlannedSession, sessions: PlannedSession[]): string | null {
  const n = nextLike(s, sessions);
  if (!n) return null;
  const p = rx(s);
  const q = rx(n);
  const weeks = Math.round(daysBetween(mondayOf(s.date), mondayOf(n.date)) / 7);
  const when = weeks === 0 ? "later this week" : weeks === 1 ? "next week" : `on ${formatDay(n.date)}`;
  const size = `${headline(n).big}${headline(n).unit}`;
  const coming = (after: string) =>
    weeks === 1 ? `Next week’s ${NAME[q.type]} ${q.type === "interval" ? "are" : "is"} ${size}${after}.` : `Your next ${NAME[q.type]} ${q.type === "interval" ? "are" : "is"} ${size} ${when}${after}.`;
  if (q.type === "easy" || q.type === "long" || q.type === "time_trial") return coming("");

  const aim = (x: typeof p) => (x.goal_s_per_km ? pace(x.goal_s_per_km) : band(x.band_s_per_km!));
  if (aim(p) !== aim(q)) return coming(`, at ${aim(q)}/km`);
  const sameRep = p.rep_m === q.rep_m && p.block_min === q.block_min && p.block_km === q.block_km;
  if (!sameRep) return coming(", at the same pace");
  if (repCount(p) === repCount(q)) return `Same again ${when}.`;
  return `Aim for the same pace ${when}, when there are ${word(repCount(q)).toLowerCase()} ${q.type === "interval" ? "reps" : "blocks"}.`;
}

function easyNotes(reasons: EasyReason[], hr: number | null, p: number, mins: number, planned: number, drift: number | null, long: boolean): string[] {
  const L = long ? JUDGING.long : JUDGING.easy;
  const notes: string[] = [];
  if (reasons.includes("hr_high") && hr !== null) notes.push(`Heart rate averaged ${hr}, above ${L.hrOnTarget} for an ${long ? "easy long run" : "easy run"}.`);
  if (reasons.includes("too_quick")) notes.push(`${pace(p)}/km is ${p < L.slightlyOffFrom ? "quicker" : "a little quicker"} than easy pace.`);
  if (reasons.includes("short")) notes.push(`You ran ${mins}min of the ${planned}min planned.`);
  if (reasons.includes("drift") && drift !== null) notes.push(`Heart rate drifted up ${drift}bpm from the first half to the second.`);
  return notes;
}

/** Easy and long runs: a change is only suggested when the run was clearly too hard, not just over the line. */
function easyChange(pace_: number, hr: number | null, drift: number | null, long: boolean): string | null {
  const L = long ? JUDGING.long : JUDGING.easy;
  const tooHard = hr !== null && (long ? hr > JUDGING.long.hrMissOver : hr >= JUDGING.easy.hrMissFrom);
  if (pace_ < L.slightlyOffFrom) return `Next time, slow to ${pace(L.onTargetSlowerThan)}/km or easier, so you’re fresh for the hard days.`;
  if (tooHard) return `Next time, ease off so it stays nearer ${L.hrOnTarget}.`;
  if (long && drift !== null && drift > JUDGING.long.driftMissOver) return "Next time, start a little slower so it stays level.";
  return null;
}

const say = (...lines: (string | null | undefined)[]) => lines.filter(Boolean).join(" ");

const SHORT: Record<Verdict, string> = { on_target: "on target", slightly_off: "slightly off", miss: "off target" };

/** `sessions` is the whole plan, for what comes next; without it that sentence is left out. */
export function howItWent(s: PlannedSession, a: Activity, hrTrace: number[] | null = null, sessions: PlannedSession[] = []): HowItWent | null {
  const r = judged(s, a, hrTrace, sessions);
  if (!r) return null;
  if (r.short !== undefined) return r as HowItWent;
  return { ...r, short: r.verdict ? SHORT[r.verdict] : "" };
}

function judged(s: PlannedSession, a: Activity, hrTrace: number[] | null, sessions: PlannedSession[]): (Omit<HowItWent, "short"> & { short?: string }) | null {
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
        return { verdict: null, headline: "Done", detail: "A sharpener for race day, so it isn’t scored.", reps: [] };
      }
      if (!paces.length) {
        return { verdict: null, headline: TITLE.noSplits, detail: `Your watch didn’t split the ${what}s, so they can’t be checked.`, reps: [] };
      }
      const goal = p.type === "goal_pace";
      const [lo, hi] = goal ? [p.goal_s_per_km!, p.goal_s_per_km!] : p.band_s_per_km!;
      const work = joinLaps([...fit.work, ...fit.rec]);
      const r = judgeRepSession({ paces, planned: n, lo, hi, goalPace: goal, threshold: p.type === "threshold", workHr: work?.avg_hr ?? null });
      const whats = `${what}${n === 1 ? "" : "s"}`;
      const count =
        r.completed < n
          ? `${word(r.completed)} of ${n} ${whats} run, ${r.onTarget} on target.`
          : r.onTarget === n
            ? n === 2
              ? `Both ${whats} on target.`
              : `All ${n} ${whats} on target.`
            : `${r.onTarget} of ${n} ${whats} on target.`;
      const target = goal ? pace(lo) : band([lo, hi]);
      const pacing = pacingOf(paces);
      const effort = effortOf(fit.work, fit.wu?.avg_hr ?? null, pacing, p.type === "threshold");
      const change = reasonToChange({ paces, onTarget: r.onTarget, lo, pacing, effort, threshold: p.type === "threshold" });
      const missing = n - r.completed;
      const detail = say(
        count,
        pacingLine(paces, r.reps, pacing, what, lo, target, Boolean(effort?.strain)),
        missing > 0 ? `The other ${missing === 1 ? what : `${missing} ${what}s`} didn’t show up on your watch.` : effortLine(effort, what, paces.length, pacing),
        change ? changeLine(change, what, lo, hi) : nextLine(s, sessions),
      );
      const short =
        r.completed < n ? `${r.completed} of ${n} ${whats}, ${r.onTarget} on target` : r.onTarget === n ? `${whats} on target` : `${r.onTarget} of ${n} ${whats} on target`;
      return { verdict: r.verdict, headline: repTitle(r, pacing, change, what), detail, short, reps: r.reps };
    }
    case "tempo": {
      const block = fit.work[0];
      if (!block?.avg_pace_s_per_km) return { verdict: null, headline: TITLE.noSplits, detail: "Your watch didn’t split the tempo block, so it can’t be checked.", reps: [] };
      const r = judgeTempo({ pace: block.avg_pace_s_per_km, lo: p.band_s_per_km![0], hi: p.band_s_per_km![1], minutes: block.time_s / 60, plannedMinutes: p.block_min! });
      // Auto Lap's 1km laps show how it was paced.
      const split = splitOf(fit.parts[0]);
      const slowed = split !== null && split > FEEDBACK.steadyWithin;
      const tooSlow = r.rep.verdict === "miss";
      const cutShort = block.time_s / 60 / p.block_min! < JUDGING.tempoMinutesOnTarget;
      const title = cutShort
        ? TITLE.short
        : tooSlow
          ? TITLE.tough
          : slowed
            ? TITLE.faded
            : r.rep.verdict === "slightly_off"
              ? TITLE.justOff
              : split === null
                ? TITLE.onPace
                : split < -FEEDBACK.steadyWithin
                  ? TITLE.strongFinish
                  : TITLE.steady;
      return {
        verdict: r.verdict,
        headline: title,
        detail: say(
          `${pace(block.avg_pace_s_per_km)}/km for ${clock(block.time_s)}, against ${band(p.band_s_per_km!)}.`,
          split === null ? null : slowed ? `The second half was ${split}secs/km slower.` : split < -FEEDBACK.steadyWithin ? "You had enough left to finish faster." : "You kept a steady pace.",
          split !== null && split > JUDGING.fadeCaution ? changeLine("faded", "block", ...p.band_s_per_km!) : tooSlow ? changeLine("missed_most", "block", ...p.band_s_per_km!) : nextLine(s, sessions),
        ),
        reps: [r.rep],
      };
    }
    case "time_trial": {
      const t = fit.work[0];
      const measuredKm = t ? t.distance_m / 1000 : (a.distance_km ?? 0);
      const time = t ? t.time_s : (a.time_s ?? 0);
      const r = judgeTrial(p.distance_km!, measuredKm, time);
      if (!r) return { verdict: null, headline: `${km(measuredKm)}km in ${clock(time)}`, detail: `Not close enough to ${p.distance_km}km to count as a checkpoint.`, reps: [] };
      const limits = JUDGING.trials[p.distance_km!];
      const detail = r.beat
        ? `Under ${clock(limits.beat)}: a big step forward.`
        : r.verdict === "on_target"
          ? `Inside the ${clock(limits.onTarget)} checkpoint.`
          : `Outside the ${clock(limits.onTarget)} checkpoint${r.verdict === "slightly_off" ? ", but only just" : ""}.`;
      const split = trialReading(p, a.laps)?.split ?? null;
      const paced =
        split === null
          ? null
          : split > ADAPTATION.trialSplitCause
            ? `Your second half was ${split}secs/km slower, so start a little easier next time.`
            : split < -ADAPTATION.trialSplitCause
              ? `Your second half was ${-split}secs/km faster, so you had more left.`
              : "You paced it evenly.";
      return { verdict: r.verdict, headline: `${clock(r.time_s)} for ${p.distance_km}km`, detail: say(detail, paced, nextLine(s, sessions)), reps: [] };
    }
    case "race":
      return { verdict: null, headline: a.time_s ? `${clock(a.time_s)} for 5km` : "Race done", detail: "Race day isn’t scored. Well run.", reps: [] };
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
      const level = long && drift !== null && a.avg_hr ? ` Heart rate ${drift > 0 ? `only rose ${drift}bpm` : "didn’t rise"} from the first half to the second.` : "";
      const summary = notes.length ? notes.slice(0, 2).join(" ") : `${pace(a.avg_pace_s_per_km)}/km${a.avg_hr ? ` at an average ${a.avg_hr}bpm` : ""}, easy as planned.${level}`;
      const detail = say(summary, easyChange(a.avg_pace_s_per_km, a.avg_hr, drift, long) ?? nextLine(s, sessions));
      return { verdict: r.verdict, headline: easyTitle(r.reasons, long), detail, reps: [] };
    }
  }
}
