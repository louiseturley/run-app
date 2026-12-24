// The Progress tab's numbers: turns saved runs into the section 3 inputs, runs the metrics,
// and words the result (design 60). The metrics themselves are in src/rules/improvement.ts.
import { fadeOf, judgeTrial } from "@/rules/judging";
import {
  adherence,
  driftFromLaps,
  easyEfficiency,
  intervalQuality,
  longRunDrift,
  thresholdQuality,
  trialProgress,
  weeklyStatus,
  type BlockSession,
  type RepSession,
  type Trend,
} from "@/rules/improvement";
import { IMPROVEMENT } from "@/rules/rules.config";
import { addDays } from "./dates";
import { pace } from "./format";
import { fitLaps, joinLaps } from "./garmin";
import { PLAN_START, weekStart } from "./plan";
import { rx } from "./session";
import type { Activity, PlannedSession } from "./types";

export interface DetailRow {
  name: string;
  sub: string;
  /** "–" when there's nothing to compare yet. */
  value: string;
  trend: Trend | null;
}

export interface ProgressSummary {
  status: Trend | "settling";
  word: string;
  why: string;
  rows: DetailRow[];
}

const WORD = { settling: "Settling in", improving: "Improving", flat: "Flat", declining: "Declining" } as const;

/** Each logged run with the session it was for. Runs saved unlinked ("Keep mine") are left out. */
function pairs(sessions: PlannedSession[], activities: Activity[]): { s: PlannedSession; a: Activity }[] {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  return activities.flatMap((a) => {
    const s = a.planned_session_id ? byId.get(a.planned_session_id) : undefined;
    return s ? [{ s, a }] : [];
  });
}

export function progressSummary(sessions: PlannedSession[], activities: Activity[], today: string, week: number): ProgressSummary {
  const done = pairs(sessions, activities);

  // 3.1: time trials and the race.
  const trials = done.flatMap(({ s, a }) => {
    const p = rx(s);
    if (p.type === "race" && a.distance_km && a.time_s) return [{ date: a.date, km: a.distance_km, time_s: a.time_s }];
    if (p.type !== "time_trial" || !p.distance_km) return [];
    const work = fitLaps(p, a.laps).work[0];
    const r = judgeTrial(p.distance_km, work ? work.distance_m / 1000 : (a.distance_km ?? 0), work ? work.time_s : (a.time_s ?? 0));
    return r ? [{ date: a.date, km: p.distance_km, time_s: r.time_s }] : [];
  });

  // 3.2: easy and long runs.
  const easy = done.flatMap(({ s, a }) => {
    const t = rx(s).type;
    return (t === "easy" || t === "long") && a.avg_pace_s_per_km && a.time_s ? [{ date: a.date, pace: a.avg_pace_s_per_km, hr: a.avg_hr, minutes: a.time_s / 60 }] : [];
  });

  // 3.3: interval reps, from the laps.
  const reps: RepSession[] = done.flatMap(({ s, a }) => {
    const p = rx(s);
    if (p.type !== "interval" || p.scored === false || !p.rep_m || a.source !== "garmin") return [];
    const work = fitLaps(p, a.laps).work.filter((l) => l.avg_pace_s_per_km);
    if (work.length < 2) return [];
    const paces = work.map((l) => l.avg_pace_s_per_km!);
    return [{ date: a.date, rep_m: p.rep_m, pace: Math.round(paces.reduce((x, y) => x + y, 0) / paces.length), hr: joinLaps(work)?.avg_hr ?? null, fade: fadeOf(paces) }];
  });

  // 3.4: threshold blocks.
  const blocks: BlockSession[] = done.flatMap(({ s, a }) => {
    if (rx(s).type !== "threshold" || a.source !== "garmin") return [];
    const all = joinLaps(fitLaps(rx(s), a.laps).work);
    return all?.avg_pace_s_per_km && all.avg_hr ? [{ date: a.date, pace: all.avg_pace_s_per_km, hr: all.avg_hr }] : [];
  });

  // 3.5: long-run drift, from the laps.
  const drifts = done.flatMap(({ s, a }) => {
    if (rx(s).type !== "long" || !a.laps?.length) return [];
    const d = driftFromLaps(a.laps);
    return d === null ? [] : [{ date: a.date, drift: d }];
  });

  const trial = trialProgress(trials, today);
  const ef = easyEfficiency(easy, today);
  const iq = intervalQuality(reps, today);
  const tq = thresholdQuality(blocks, today);
  const lr = longRunDrift(drifts, today);

  // 3.6: sessions done over the last 4 weeks, counting only days that have come.
  const from = [PLAN_START, addDays(weekStart(week), -21)].sort()[1];
  const due = sessions.filter((s) => s.date >= from && s.date <= today && (s.date < today || s.status === "done"));
  const doneCount = due.filter((s) => s.status === "done").length;
  const early = week < IMPROVEMENT.statusFromWeek;

  const rows: DetailRow[] = [
    ef
      ? {
          name: "Easy runs",
          sub: ef.trend === "improving" ? "Faster at the same heart rate" : ef.trend === "declining" ? "Slower at the same heart rate" : "Pace at the same heart rate",
          value: ef.trend === "flat" ? "Steady" : `${Math.abs(Math.round(ef.pct))}%`,
          trend: ef.trend,
        }
      : { name: "Easy runs", sub: "Pace at the same heart rate", value: "–", trend: null },
    iq
      ? iq.byHr && iq.now.hr !== null && iq.before.hr !== null
        ? { name: "Intervals", sub: `${iq.now.rep_m}m reps, heart rate was ${iq.before.hr}bpm`, value: `${iq.now.hr}bpm`, trend: iq.trend }
        : { name: "Intervals", sub: `${iq.now.rep_m}m reps, was ${pace(iq.before.pace)}/km`, value: `${pace(iq.now.pace)}/km`, trend: iq.trend }
      : { name: "Intervals", sub: "Rep pace and heart rate", value: "–", trend: null },
    tq
      ? tq.byPace
        ? { name: "Threshold", sub: `Pace at ${tq.now.hr}bpm, was ${pace(tq.before.pace)}/km`, value: `${pace(tq.now.pace)}/km`, trend: tq.trend }
        : { name: "Threshold", sub: `Heart rate at ${pace(tq.now.pace)}/km, was ${tq.before.hr}bpm`, value: `${tq.now.hr}bpm`, trend: tq.trend }
      : { name: "Threshold", sub: "Heart rate at threshold pace", value: "–", trend: null },
    lr
      ? lr.trend === "flat"
        ? { name: "Long runs", sub: "Heart rate drift", value: "Steady", trend: "flat" }
        : { name: "Long runs", sub: `Heart rate drift, was ${Math.round(lr.before)}bpm`, value: `${Math.round(lr.now)}bpm`, trend: lr.trend }
      : { name: "Long runs", sub: "Heart rate drift", value: "–", trend: null },
    { name: "Sessions done", sub: early ? "Since the plan started" : "Last 4 weeks", value: due.length ? `${doneCount} of ${due.length}` : "–", trend: null },
  ];

  const status = weeklyStatus(week, [trial?.trend ?? null, ef?.trend ?? null, iq?.trend ?? null, tq?.trend ?? null, lr?.trend ?? null]);
  const named: [string, Trend | null][] = [
    ["your time trial", trial?.trend ?? null],
    ["easy runs", ef?.trend ?? null],
    ["intervals", iq?.trend ?? null],
    ["threshold", tq?.trend ?? null],
    ["long runs", lr?.trend ?? null],
  ];
  const up = named.filter(([, t]) => t === "improving").map(([n]) => n);
  const down = named.filter(([, t]) => t === "declining").map(([n]) => n);
  const measured = named.filter(([, t]) => t !== null).length;
  const sessionsNote = due.length ? `you’ve done ${doneCount} of ${due.length} sessions` : "";
  const rating = adherence(doneCount, due.length);

  let why: string;
  if (status === "settling") {
    why = `Week ${week} is about settling in. From week ${IMPROVEMENT.statusFromWeek} this shows whether you’re improving, once there are four weeks of runs to compare.`;
  } else if (status === "improving") {
    why = `${cap(list(up))} ${up.length > 2 ? "are all" : "are both"} stronger than four weeks ago${sessionsNote ? `, and ${sessionsNote}` : ""}.`;
  } else if (status === "declining") {
    why = `${cap(list(down))} have slipped compared with four weeks ago. Check your sleep and how much you’re doing.`;
  } else if (measured < 2) {
    why = "There aren’t enough runs to compare with four weeks ago yet. Keep logging them and this fills in.";
  } else if (up.length && down.length) {
    why = `${cap(list(up))} ${plural(up) ? "are" : "is"} stronger, but ${list(down)} ${plural(down) ? "have" : "has"} slipped.`;
  } else if (up.length) {
    why = `${cap(list(up))} ${plural(up) ? "are" : "is"} stronger than four weeks ago; the rest is about the same.`;
  } else {
    why = "Much the same as four weeks ago. That’s normal between big steps.";
  }
  if (status !== "settling" && rating === "poor") why += ` You’ve done ${doneCount} of ${due.length} sessions, so some of this may be missed runs.`;

  return { status, word: WORD[status], why, rows };
}

/** "Easy runs are", "Threshold is": one name can still be a plural ("easy runs", "intervals", "long runs"). */
const plural = (names: string[]) => names.length > 1 || names[0].endsWith("s");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (items: string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
