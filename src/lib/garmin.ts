// Matching Garmin runs to planned sessions, and lining laps up with the planned steps.
// Plain functions with no screens, so they can be tested (garmin.test.ts).
import { COOLDOWN_MIN, EASY_BAND, RACE_GOAL_S, WARMUP_MIN } from "./plan";
import { band, clock, km, pace, runKm } from "./format";
import { estimateKm, isQuality, lookOf, recoveryMinutes, repCount, rx } from "./session";
import type { Activity, GarminRun, Lap, PlannedSession, Prescription } from "./types";

const LAVENDER = "#8F98FF";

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
  /** Every lap's role, when the laps follow the planned layout exactly (after blips are folded in). */
  roles: Role[] | null;
  /** The work reps, in order. */
  work: Lap[];
  /** The laps each rep was joined from: one, or several when Auto Lap cut it at each km. */
  parts: Lap[][];
  /** The warm up and cool down, each as one lap even when the watch split them (auto laps every km). */
  wu: Lap | null;
  cd: Lap | null;
  /** The jogs between reps, each as one lap, in order. */
  rec: Lap[];
  /** The jog after the last rep, before the cool down. Null when there wasn't one. */
  lastRec: Lap | null;
}

/** A stray lap of a few metres or seconds, from a double press of the lap button. */
const isBlip = (l: Lap) => l.distance_m < 30 || l.time_s < 10;

/** Several laps as one: total distance and time, average heart rate weighted by time. */
export function joinLaps(laps: Lap[]): Lap | null {
  if (!laps.length) return null;
  if (laps.length === 1) return laps[0];
  const time_s = laps.reduce((t, l) => t + l.time_s, 0);
  const distance_m = laps.reduce((d, l) => d + l.distance_m, 0);
  const withHr = laps.filter((l) => l.avg_hr !== null);
  const hrTime = withHr.reduce((t, l) => t + l.time_s, 0);
  const maxes = laps.map((l) => l.max_hr).filter((x): x is number => x !== null);
  return {
    distance_m,
    time_s,
    avg_pace_s_per_km: distance_m > 0 ? Math.round(time_s / (distance_m / 1000)) : null,
    avg_hr: hrTime ? Math.round(withHr.reduce((t, l) => t + l.avg_hr! * l.time_s, 0) / hrTime) : null,
    max_hr: maxes.length ? Math.max(...maxes) : null,
  };
}

/** Folds each blip into the lap before it (or after it, at the start), so it doesn't count as a lap. */
function foldBlips(laps: Lap[]): Lap[] {
  const out: Lap[] = [];
  let carry: Lap[] = [];
  for (const l of laps) {
    if (isBlip(l)) {
      if (out.length) out[out.length - 1] = joinLaps([out[out.length - 1], l])!;
      else carry.push(l);
    } else {
      out.push(carry.length ? joinLaps([...carry, l])! : l);
      carry = [];
    }
  }
  return out;
}

const none = (work: Lap[] = [], parts: Lap[][] = []): LapFit => ({ roles: null, work, parts, wu: null, cd: null, rec: [], lastRec: null });

/** A lap the watch started by itself at 1km (Auto Lap), rather than at the end of a step. */
const isAutoLap = (l: Lap) => Math.abs(l.distance_m - 1000) <= 30;

/**
 * The reps, in order, each as one lap. Auto Lap cuts a rep longer than 1km into 1km laps and a remainder (an 8min
 * block is 1km and about 600m), so quick laps in a row are joined when they add up to a rep.
 */
function findReps(laps: Lap[], t: NonNullable<ReturnType<typeof repTarget>>, count: number): { lap: Lap; from: number; to: number }[] {
  const out: { lap: Lap; from: number; to: number }[] = [];
  const quick = (l: Lap) => l.avg_pace_s_per_km !== null && l.avg_pace_s_per_km <= t.slowest;
  for (let i = 0; i < laps.length && out.length < count; i++) {
    let best: { to: number; off: number } | null = null;
    let total = 0;
    for (let j = i; j < laps.length && quick(laps[j]); j++) {
      total += t.by === "distance" ? laps[j].distance_m : laps[j].time_s;
      const off = Math.abs(total - t.value) / t.value;
      if (off <= 0.15 && (!best || off < best.off)) best = { to: j, off };
      // Only a lap the watch cut at 1km carries on into the next one.
      if (total >= t.value * 1.15 || !isAutoLap(laps[j])) break;
    }
    if (best) {
      out.push({ lap: joinLaps(laps.slice(i, best.to + 1))!, from: i, to: best.to });
      i = best.to;
    }
  }
  return out;
}

/** Within 15% of the planned rep, by distance or time, as in findReps. */
function aboutRepSize(p: Prescription, l: Lap): boolean {
  const t = repTarget(p);
  return !t || Math.abs((t.by === "distance" ? l.distance_m : l.time_s) - t.value) / t.value <= 0.15;
}

/** How much slower than usual a rep can be and still count, when the usual limit doesn't find them all. Still quicker than a warm up or jog. */
const HARD_DAY_SLACK = 30;

/** Finds the work reps among the laps, and the warm up, jogs and cool down around them. */
export function fitLaps(p: Prescription, raw: Lap[] | null | undefined): LapFit {
  if (!raw || raw.length < 2) return none();
  const laps = foldBlips(raw);
  if (laps.length < 2) return none();

  // A watch workout: one lap per step, exactly as planned.
  for (const layout of layouts(p)) {
    if (layout.length === laps.length) {
      const of = (role: Role) => laps.filter((_, i) => layout[i] === role);
      // The same number of laps can be chance (a plain run of 6km), so the reps have to be about the right size too.
      if (!of("work").every((l) => aboutRepSize(p, l))) continue;
      const n = repCount(p);
      return { roles: layout, work: of("work"), parts: of("work").map((l) => [l]), wu: joinLaps(of("wu")), cd: joinLaps(of("cd")), rec: of("rec").slice(0, Math.max(n - 1, 0)), lastRec: of("rec")[n - 1] ?? null };
    }
  }

  // Otherwise spot the reps by distance (or time) and pace.
  const t = repTarget(p);
  if (!t) return none();
  let at = findReps(laps, t, repCount(p));
  if (at.length < repCount(p)) {
    const slower = findReps(laps, { ...t, slowest: t.slowest + HARD_DAY_SLACK }, repCount(p));
    if (slower.length === repCount(p)) at = slower;
  }
  const work = at.map(({ lap }) => lap);
  const parts = at.map(({ from, to }) => laps.slice(from, to + 1));
  // Only name the laps around the reps when every rep was found; a missing rep would be taken for a jog.
  if (!at.length || at.length < repCount(p)) return none(work, parts);

  const first = at[0].from;
  const last = at[at.length - 1].to;
  const rec: Lap[] = [];
  for (let k = 0; k < at.length - 1; k++) {
    const between = joinLaps(laps.slice(at[k].to + 1, at[k + 1].from));
    if (between) rec.push(between);
  }
  // A jog straight after the last rep, the same length as the others, isn't part of the cool down.
  let after = laps.slice(last + 1);
  let lastRec: Lap | null = null;
  if (after.length > 1 && rec.length) {
    const jog = after[0];
    const avgDist = rec.reduce((d, l) => d + l.distance_m, 0) / rec.length;
    const avgTime = rec.reduce((d, l) => d + l.time_s, 0) / rec.length;
    if (Math.abs(jog.distance_m - avgDist) / avgDist <= 0.25 || Math.abs(jog.time_s - avgTime) / avgTime <= 0.25) {
      lastRec = jog;
      after = after.slice(1);
    }
  }
  return { roles: null, work, parts, wu: joinLaps(laps.slice(0, first)), cd: joinLaps(after), rec, lastRec };
}

// ---------- Easy and long runs ----------

export interface EasyFit {
  /** The easy running, as the watch split it: Auto Lap's 1km laps, then what's left. */
  easy: Lap[];
  /** The strides, in order. */
  strides: Lap[];
  /** The walk or jog after each stride, each as one lap. */
  rec: Lap[];
  /** Any running after the last walk or jog, as one lap. */
  after: Lap | null;
}

/** A stride is 20secs. The pace limit is loose: it only has to tell one from an easy lap, as GPS is rough over 80m. */
const isStride = (l: Lap) => l.time_s >= 14 && l.time_s <= 28 && l.avg_pace_s_per_km !== null && l.avg_pace_s_per_km <= 330;
/** The most a walk or jog between strides can take (the plan has 60secs), in seconds. */
const STRIDE_REST_MAX = 150;

/** The easy running, and the strides after it if there were any. */
export function fitEasy(p: Prescription, raw: Lap[] | null | undefined): EasyFit {
  const laps = foldBlips(raw ?? []);
  if (!p.strides) return { easy: laps, strides: [], rec: [], after: null };
  // Back from the last stride, so a short quick lap earlier in the run isn't taken for one.
  const at: number[] = [];
  let rest = 0;
  for (let i = laps.length - 1; i >= 0; i--) {
    if (isStride(laps[i])) {
      at.unshift(i);
      rest = 0;
    } else if (at.length && (rest += laps[i].time_s) > STRIDE_REST_MAX) break;
  }
  if (!at.length) return { easy: laps, strides: [], rec: [], after: null };
  const last = at[at.length - 1];
  const rec: Lap[] = [];
  for (let k = 0; k < at.length - 1; k++) {
    const between = joinLaps(laps.slice(at[k] + 1, at[k + 1]));
    if (between) rec.push(between);
  }
  let after = laps.slice(last + 1);
  if (after.length && after[0].time_s <= STRIDE_REST_MAX) {
    rec.push(after[0]);
    after = after.slice(1);
  }
  return { easy: laps.slice(0, at[0]), strides: at.map((i) => laps[i]), rec, after: joinLaps(after) };
}

/** The watch's own laps for the hard parts of a run (reps, blocks or strides), to shade on the heart rate graph. */
export function hardLaps(p: Prescription, laps: Lap[] | null | undefined): Lap[] {
  return p.type === "easy" ? fitEasy(p, laps).strides : fitLaps(p, laps).parts.flat();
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
  /** A jog after a rep: hidden on the finished workout until "Show recoveries" is on. */
  recovery?: boolean;
  /** Null shows a dash. main is the pace (the target), sub the time taken; time trials and the race lead with the time. */
  actual: { main: string; sub: string } | null;
}

/** Pace big, time small. Falls back to the time alone when a lap has no pace. */
const paceFirst = (time_s: number, paceS: number | null | undefined): ActualRow["actual"] =>
  paceS ? { main: `${pace(paceS)}/km`, sub: clock(time_s) } : { main: clock(time_s), sub: "" };
const timeFirst = (time_s: number, paceS: number | null | undefined): ActualRow["actual"] => ({ main: clock(time_s), sub: paceS ? `${pace(paceS)}/km` : "" });

const lapActual = (l: Lap | undefined, byTime = false): ActualRow["actual"] =>
  l ? (byTime ? timeFirst : paceFirst)(l.time_s, l.avg_pace_s_per_km) : null;

/** The planned recovery between reps, from the plan's "400 m easy jog". No "Plan": the watch sets it, so it's always what was run. */
function recoveryPlan(p: Prescription): string {
  if (p.strides) return "1min walk or jog";
  if (p.type !== "interval") return `${recoveryMinutes(p)}min jog`;
  const m = p.recovery?.match(/(\d+)\s*m\b/);
  return m ? `${m[1]}m jog` : "easy jog";
}

/** All the recoveries as one row, with their average pace and time. Null when there are fewer than two, as there's nothing to average. */
export function recoveriesRow(session: PlannedSession, activity: Activity | null): ActualRow | null {
  const p = rx(session);
  const planned = actualRows(session, activity).filter((r) => r.recovery).length;
  if (planned < 2) return null;
  const raw = activity?.source === "garmin" ? activity.laps : null;
  const fit = fitLaps(p, raw);
  const laps = p.strides ? fitEasy(p, raw).rec : fit.lastRec ? [...fit.rec, fit.lastRec] : fit.rec;
  const time = laps.reduce((sum, l) => sum + l.time_s, 0);
  const metres = laps.reduce((sum, l) => sum + l.distance_m, 0);
  return {
    label: "Recoveries",
    plan: `${planned} × ${recoveryPlan(p)}`,
    color: LAVENDER,
    actual: laps.length ? paceFirst(Math.round(time / laps.length), metres ? time / (metres / 1000) : null) : null,
  };
}

/** Easy running km by km, from Auto Lap: "Km 1", "Km 2", then "Last 0.91km". Null when the watch didn't split it. */
function kmRows(laps: Lap[], paces: [number, number]): ActualRow[] | null {
  if (laps.length < 2) return null;
  let n = 0;
  return laps.map((l, i) => {
    const label = isAutoLap(l) ? `Km ${++n}` : `${i === laps.length - 1 ? "Last " : ""}${runKm(l.distance_m / 1000)}km`;
    return { label, plan: `Plan ${band(paces)}/km`, color: LAVENDER, actual: lapActual(l) };
  });
}

/** Step by step, plan against actual, for a completed session. */
export function actualRows(session: PlannedSession, activity: Activity | null): ActualRow[] {
  const p = rx(session);
  const color = lookOf(session).color;
  const laps = activity?.source === "garmin" ? activity.laps : null;
  const fit = fitLaps(p, laps);
  const whole = (byTime: boolean): ActualRow["actual"] =>
    activity?.time_s && activity.avg_pace_s_per_km ? (byTime ? timeFirst : paceFirst)(activity.time_s, activity.avg_pace_s_per_km) : null;
  const wholeRun = whole(false);

  const easyPlan = (min: number) => `Plan ${clock(min * 60)} · ${band(EASY_BAND)} easy`;
  const wu: ActualRow = { label: "Warm up", plan: `Plan ${clock(WARMUP_MIN * 60)} · easy`, color: LAVENDER, actual: lapActual(fit.wu ?? undefined) };
  const cd: ActualRow = { label: "Cool down", plan: `Plan ${clock(COOLDOWN_MIN * 60)} · easy`, color: LAVENDER, actual: lapActual(fit.cd ?? undefined) };
  const rec = fit.lastRec ? [...fit.rec, fit.lastRec] : fit.rec;
  // The plan has a jog after every rep. The last one only goes missing when the laps show it wasn't run.
  const jogs = repCount(p) - (fit.work.length && !fit.lastRec ? 1 : 0);

  if (session.source === "manual") {
    return kmRows(fitEasy(p, laps).easy, EASY_BAND) ?? [{ label: "Easy run", plan: easyPlan(p.minutes ?? 0), color: LAVENDER, actual: wholeRun }];
  }

  switch (p.type) {
    case "interval": {
      const n = p.reps!;
      const [lo, hi] = p.band_s_per_km!;
      // Each rep, with the jog after it (the last one too, if it was run), so the jogs sit where they happened.
      const rows: ActualRow[] = [wu];
      for (let i = 0; i < n; i++) {
        rows.push({ label: `Rep ${i + 1}`, plan: `Plan ${band([lo, hi])}/km`, color, work: true, actual: lapActual(fit.work[i]) });
        if (i < jogs) rows.push({ label: "Recovery", plan: recoveryPlan(p), color: LAVENDER, recovery: true, actual: lapActual(rec[i]) });
      }
      return [...rows, cd];
    }
    case "threshold":
    case "goal_pace": {
      const n = p.blocks!;
      const plan =
        p.type === "threshold" ? `Plan ${clock(p.block_min! * 60)} · ${band(p.band_s_per_km!)}` : `Plan ${km(p.block_km!)}km · ${pace(p.goal_s_per_km!)}`;
      const rows: ActualRow[] = [wu];
      for (let i = 0; i < n; i++) {
        rows.push({ label: `Block ${i + 1}`, plan, color, work: true, actual: lapActual(fit.work[i]) });
        if (i < jogs) rows.push({ label: "Recovery", plan: recoveryPlan(p), color: LAVENDER, recovery: true, actual: lapActual(rec[i]) });
      }
      return [...rows, cd];
    }
    case "tempo":
      return [wu, { label: "Tempo", plan: `Plan ${clock(p.block_min! * 60)} · ${band(p.band_s_per_km!)}`, color, work: true, actual: lapActual(fit.work[0]) }, cd];
    case "time_trial":
      return [wu, { label: "Time trial", plan: `Plan ${p.distance_km}km · hard and even`, color, work: true, actual: lapActual(fit.work[0], true) }, cd];
    case "race": {
      const g = p.goal_s ?? RACE_GOAL_S;
      return [{ label: "Race", plan: `Plan ${clock(g)} · ${pace(g / 5)}/km`, color, work: true, actual: whole(true) }];
    }
    case "long":
      return kmRows(fitEasy(p, laps).easy, p.band_s_per_km ?? EASY_BAND) ?? [{ label: "Long run", plan: `Plan ${clock(p.minutes! * 60)} · ${band(p.band_s_per_km!)}`, color: LAVENDER, actual: wholeRun }];
    default: {
      const { easy, strides, rec: rests, after } = fitEasy(p, laps);
      // With the strides split off, the easy part's own pace is known.
      const easyPart = strides.length && easy.length ? lapActual(joinLaps(easy)!) : wholeRun;
      const rows: ActualRow[] = kmRows(easy, EASY_BAND) ?? [{ label: "Easy run", plan: easyPlan(p.minutes ?? 0), color: LAVENDER, actual: easyPart }];
      if (!p.strides) return rows;
      if (!strides.length) return [...rows, { label: "Strides", plan: `Plan ${p.strides} × 20secs`, color: "#00C9B7", work: true, actual: null }];
      for (let i = 0; i < Math.max(p.strides, strides.length); i++) {
        rows.push({ label: `Stride ${i + 1}`, plan: "Plan 20secs", color: "#00C9B7", work: true, actual: lapActual(strides[i]) });
        if (rests[i]) rows.push({ label: "Recovery", plan: recoveryPlan(p), color: LAVENDER, recovery: true, actual: lapActual(rests[i]) });
      }
      if (after) rows.push({ label: "Easy jog", plan: "After the strides", color: LAVENDER, actual: lapActual(after) });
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
