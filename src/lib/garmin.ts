// Matching Garmin runs to planned sessions, and lining laps up with the planned steps.
// Plain functions with no screens, so they can be tested (garmin.test.ts).
import { COOLDOWN_MIN, EASY_BAND, RACE_GOAL_S, WARMUP_MIN } from "./plan";
import { band, clock, km, pace, round5 } from "./format";
import { estimateKm, isQuality, lookOf, recoveryMinutes, repCount, rx } from "./session";
import type { Activity, GarminRun, Lap, PlannedSession, Prescription } from "./types";

const LAVENDER = "#A9AEEA";

// ---------- Which Garmin run is this session? ----------

/**
 * Garmin runs that could be this session: on the same day, not already saved against another
 * session, closest in distance to the plan first.
 */
export function candidates(session: PlannedSession, runs: GarminRun[], activities: Activity[]): GarminRun[] {
  const takenByOthers = new Set(
    activities.filter((a) => a.external_id && a.planned_session_id && a.planned_session_id !== session.id).map((a) => a.external_id!),
  );
  const target = estimateKm(session);
  return runs
    .filter((r) => r.date === session.date && !takenByOthers.has(r.external_id))
    .sort((a, b) => Math.abs(a.distance_km - target) - Math.abs(b.distance_km - target));
}

/**
 * For a run typed in by hand: Garmin runs that have turned up since for the same day.
 * Runs already saved anywhere (or set aside with "Keep mine") are left out.
 */
export function laterFinds(session: PlannedSession, runs: GarminRun[], activities: Activity[]): GarminRun[] {
  const known = new Set(activities.map((a) => a.external_id).filter(Boolean));
  return candidates(session, runs, activities).filter((r) => !known.has(r.external_id));
}

// ---------- Lining laps up with the plan ----------

type Role = "wu" | "work" | "rec" | "cd";

function isRepSession(p: Prescription): boolean {
  return p.type === "interval" || p.type === "threshold" || p.type === "goal_pace";
}

function isSingleBlock(p: Prescription): boolean {
  return p.type === "tempo" || p.type === "time_trial";
}

/** The lap layouts a watch workout (or pressing lap) gives: with or without a jog after the last rep. */
function layouts(p: Prescription): Role[][] {
  if (isSingleBlock(p)) return [["wu", "work", "cd"]];
  if (!isRepSession(p)) return [];
  const n = repCount(p);
  const between: Role[] = ["wu"];
  for (let i = 0; i < n; i++) between.push("work", ...(i < n - 1 ? (["rec"] as Role[]) : []));
  const after: Role[] = ["wu"];
  for (let i = 0; i < n; i++) after.push("work", "rec");
  return [
    [...between, "cd"],
    [...after, "cd"],
  ];
}

/** What a work rep should look like, to spot reps when the laps don't follow a layout. */
function repTarget(p: Prescription): { by: "distance" | "time"; value: number; slowest: number } | null {
  switch (p.type) {
    case "interval":
      return { by: "distance", value: p.rep_m!, slowest: p.band_s_per_km![1] + 30 };
    case "goal_pace":
      return { by: "distance", value: p.block_km! * 1000, slowest: p.goal_s_per_km! + 30 };
    case "time_trial":
      return { by: "distance", value: p.distance_km! * 1000, slowest: 330 };
    case "threshold":
    case "tempo":
      return { by: "time", value: p.block_min! * 60, slowest: p.band_s_per_km![1] + 30 };
    default:
      return null;
  }
}

export interface LapFit {
  /** Every lap's role, when the laps follow the planned layout exactly. */
  roles: Role[] | null;
  /** The work reps, in order. */
  work: Lap[];
}

/** Finds the work reps among the laps. Empty when the run wasn't split in a way that shows them. */
export function fitLaps(p: Prescription, laps: Lap[] | null | undefined): LapFit {
  if (!laps || laps.length < 2) return { roles: null, work: [] };
  for (const layout of layouts(p)) {
    if (layout.length === laps.length) {
      return { roles: layout, work: laps.filter((_, i) => layout[i] === "work") };
    }
  }
  const t = repTarget(p);
  if (!t) return { roles: null, work: [] };
  const work = laps
    .filter((l) => {
      const v = t.by === "distance" ? l.distance_m : l.time_s;
      return Math.abs(v - t.value) / t.value <= 0.15 && l.avg_pace_s_per_km !== null && l.avg_pace_s_per_km <= t.slowest;
    })
    .slice(0, repCount(p));
  return { roles: null, work };
}

// ---------- What the screens show ----------

/** The rep check on "Is this your run?": "Threshold blocks · aim 4:58–5:05" and the rep paces. */
export function repCheck(session: PlannedSession, laps: Lap[] | null | undefined): { label: string; paces: number[] } | null {
  if (!isQuality(session)) return null;
  const p = rx(session);
  const { work } = fitLaps(p, laps);
  const paces = work.map((l) => l.avg_pace_s_per_km).filter((x): x is number => x !== null);
  if (!paces.length) return null;
  switch (p.type) {
    case "interval":
      return { label: `${p.rep_m}m reps · aim ${band(p.band_s_per_km!)}`, paces };
    case "threshold":
      return { label: `Threshold blocks · aim ${band(p.band_s_per_km!)}`, paces };
    case "tempo":
      return { label: `Tempo · aim ${band(p.band_s_per_km!)}`, paces };
    case "goal_pace":
      return { label: `Goal pace blocks · aim ${pace(p.goal_s_per_km!)}`, paces };
    case "time_trial":
      return { label: `${p.distance_km}km time trial`, paces };
    default:
      return null;
  }
}

/** The end of the "Found on your Garmin" line: ", with both blocks split". */
export function splitNote(session: PlannedSession, laps: Lap[] | null | undefined): string {
  if (!isQuality(session)) return "";
  const p = rx(session);
  const n = repCount(p);
  const { work } = fitLaps(p, laps);
  if (!work.length || work.length < n || n < 2) return "";
  const what = p.type === "interval" ? "reps" : "blocks";
  return n === 2 ? `, with both ${what} split` : `, with all ${n} ${what} split`;
}

export interface ActualRow {
  label: string;
  plan: string;
  color: string;
  work?: boolean;
  /** Null shows a dash. */
  actual: { main: string; sub: string } | null;
}

const lapActual = (l: Lap | undefined): ActualRow["actual"] =>
  l ? { main: clock(l.time_s), sub: l.avg_pace_s_per_km ? `${pace(l.avg_pace_s_per_km)}/km` : "" } : null;

/** Step by step, plan against actual, for a completed session. */
export function actualRows(session: PlannedSession, activity: Activity | null): ActualRow[] {
  const p = rx(session);
  const color = lookOf(session).color;
  const laps = activity?.source === "garmin" ? activity.laps : null;
  const fit = fitLaps(p, laps);
  const byRole = (role: Role) => (fit.roles && laps ? laps.filter((_, i) => fit.roles![i] === role) : []);
  const wholeRun: ActualRow["actual"] =
    activity?.time_s && activity.avg_pace_s_per_km ? { main: clock(activity.time_s), sub: `${pace(activity.avg_pace_s_per_km)}/km` } : null;

  const easyPlan = (min: number) => `Plan ${clock(min * 60)} · ${band(EASY_BAND)} easy`;
  const wu: ActualRow = { label: "Warm up", plan: easyPlan(WARMUP_MIN), color: LAVENDER, actual: lapActual(byRole("wu")[0]) };
  const cd: ActualRow = { label: "Cool down", plan: easyPlan(COOLDOWN_MIN), color: LAVENDER, actual: lapActual(byRole("cd")[0]) };
  const rec = byRole("rec");

  if (session.source === "manual") {
    return [{ label: "Easy run", plan: easyPlan(p.minutes ?? 0), color: LAVENDER, actual: wholeRun }];
  }

  switch (p.type) {
    case "interval": {
      const n = p.reps!;
      const [lo, hi] = p.band_s_per_km!;
      const t = (sp: number) => clock(round5((p.rep_m! / 1000) * sp));
      const reps: ActualRow[] = Array.from({ length: n }, (_, i) => ({
        label: `Rep ${i + 1}`,
        plan: `Plan ${t(lo)}–${t(hi)}`,
        color,
        work: true,
        actual: lapActual(fit.work[i]),
      }));
      const jogs = rec.slice(0, n - 1);
      const jogTime = jogs.reduce((s, l) => s + l.time_s, 0);
      const jogDist = jogs.reduce((s, l) => s + l.distance_m, 0);
      const jogRow: ActualRow = {
        label: "Jogs",
        plan: `Plan ${n - 1} × 400m`,
        color: LAVENDER,
        actual: jogs.length ? { main: `${clock(jogTime / jogs.length)} avg`, sub: jogDist ? `${pace(jogTime / (jogDist / 1000))}/km` : "" } : null,
      };
      return [wu, ...reps, ...(n > 1 ? [jogRow] : []), cd];
    }
    case "threshold":
    case "goal_pace": {
      const n = p.blocks!;
      const plan =
        p.type === "threshold" ? `Plan ${clock(p.block_min! * 60)} · ${band(p.band_s_per_km!)}` : `Plan ${km(p.block_km!)}km · ${pace(p.goal_s_per_km!)}`;
      const rows: ActualRow[] = [wu];
      for (let i = 0; i < n; i++) {
        rows.push({ label: `Block ${i + 1}`, plan, color, work: true, actual: lapActual(fit.work[i]) });
        if (i < n - 1) rows.push({ label: "Easy jog", plan: `Plan ${clock(recoveryMinutes(p) * 60)}`, color: LAVENDER, actual: lapActual(rec[i]) });
      }
      return [...rows, cd];
    }
    case "tempo":
      return [wu, { label: "Tempo", plan: `Plan ${clock(p.block_min! * 60)} · ${band(p.band_s_per_km!)}`, color, work: true, actual: lapActual(fit.work[0]) }, cd];
    case "time_trial":
      return [wu, { label: "Time trial", plan: `Plan ${p.distance_km}km · hard and even`, color, work: true, actual: lapActual(fit.work[0]) }, cd];
    case "race": {
      const g = p.goal_s ?? RACE_GOAL_S;
      return [{ label: "Race", plan: `Plan ${clock(g)} · ${pace(g / 5)}/km`, color, work: true, actual: wholeRun }];
    }
    case "long":
      return [{ label: "Long run", plan: `Plan ${clock(p.minutes! * 60)} · ${band(p.band_s_per_km!)}`, color: LAVENDER, actual: wholeRun }];
    default: {
      const rows: ActualRow[] = [{ label: "Easy run", plan: easyPlan(p.minutes ?? 0), color: LAVENDER, actual: wholeRun }];
      if (p.strides) rows.push({ label: "Strides", plan: `Plan ${p.strides} × 20secs`, color: "#16BDB5", work: true, actual: null });
      return rows;
    }
  }
}

/** True when a quality session has no lap detail, so the "For splits next time" tip shows. */
export function needsSplitsTip(session: PlannedSession, activity: Activity | null): boolean {
  if (!isQuality(session) || !activity) return false;
  return fitLaps(rx(session), activity.source === "garmin" ? activity.laps : null).work.length === 0;
}

// ---------- Typing a run in by hand ----------

/** "7.1" or "7,1" -> 7.1 km. Null if it doesn't look like a run's distance. */
export function parseKm(input: string): number | null {
  const n = Number(input.trim().replace(",", "."));
  return Number.isFinite(n) && n >= 0.5 && n <= 60 ? Math.round(n * 100) / 100 : null;
}

/**
 * Average pace to seconds per km. The iPhone number pad has no colon, so "5.24", "5:24" and
 * "524" all mean 5:24. Null if it isn't a pace between 2:30 and 12:00.
 */
export function parsePace(input: string): number | null {
  const s = input.trim().replace(",", ".");
  let m: number;
  let sec: number;
  const sep = s.match(/^(\d{1,2})[:.](\d{2})$/);
  const digits = s.match(/^(\d{1,2})(\d{2})$/);
  if (sep) [m, sec] = [Number(sep[1]), Number(sep[2])];
  else if (digits) [m, sec] = [Number(digits[1]), Number(digits[2])];
  else return null;
  if (sec > 59) return null;
  const total = m * 60 + sec;
  return total >= 150 && total <= 720 ? total : null;
}
