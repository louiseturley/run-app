// Planned runs as watch workouts. The server puts these on the intervals.icu calendar, and intervals.icu
// sends the next 7 days on to Garmin Connect and the watch. Plain functions, tested in watch.test.ts.
//
// Workout text notes: "m" means minutes in intervals.icu, so distances are always in km. Warm ups, jogs and
// cool downs are open steps with no pace, so the watch never nags (tested on Louise's watch, 23 Dec 2026: the fast
// runs keep their paces). Strides and the time trial have a wide range.
import { addDays, mondayOf } from "./dates";
import { pace } from "./format";
import { COOLDOWN_MIN, EASY_BAND, RACE_GOAL_S, WARMUP_MIN } from "./plan";
import { recoveryMinutes, rx, title } from "./session";
import type { PlannedSession, Prescription } from "./types";

/** Louise built week 1's workouts by hand, so the app sends runs from week 2 on. */
export const WATCH_FROM = "2026-12-28";

const PREFIX = "run-app:";
const STRIDE: [number, number] = [180, 300];
const TRIAL: [number, number] = [255, 315]; // hard and even: wide enough to run by feel
const GOAL_WINDOW = 3; // docs/rules.md section 2: goal pace minus 3 to plus 3

type Intensity = "warmup" | "interval" | "recovery" | "cooldown";

/** "- Warm up 12m intensity=warmup": a length and nothing to hit. */
const open = (label: string, length: string, intensity: Intensity) => `- ${label} ${length} intensity=${intensity}`;

/** "- Fast run 0.6km 4:35-4:25/km Pace intensity=interval" */
function step(label: string, length: string, [fast, slow]: [number, number], intensity?: Intensity): string {
  return `- ${label} ${length} ${pace(slow)}-${pace(fast)}/km Pace${intensity ? ` intensity=${intensity}` : ""}`;
}

const repeat = (count: number, steps: string[]) => [`${count}x`, ...steps].join("\n");
const goalBand = (g: number): [number, number] => [g - GOAL_WINDOW, g + GOAL_WINDOW];

/** The workout in intervals.icu's text format. Same steps as "Step by step" in the app (session.ts). */
export function watchText(p: Prescription): string {
  const wu = open("Warm up", `${WARMUP_MIN}m`, "warmup");
  const cd = open("Cool down", `${COOLDOWN_MIN}m`, "cooldown");
  const jog = (length: string) => open("Easy jog", length, "recovery");
  // A blank line goes around every repeat, or intervals.icu reads the steps after it as part of the repeat.
  const join = (...parts: string[]) => parts.join("\n\n");

  switch (p.type) {
    case "interval":
      return join(wu, repeat(p.reps!, [step("Fast run", `${p.rep_m! / 1000}km`, p.band_s_per_km!, "interval"), jog("0.4km")]), cd);
    case "threshold":
      return join(wu, repeat(p.blocks!, [step("Threshold", `${p.block_min}m`, p.band_s_per_km!, "interval"), jog(`${recoveryMinutes(p)}m`)]), cd);
    case "goal_pace":
      return join(
        wu,
        repeat(p.blocks!, [step("Goal pace", `${p.block_km}km`, goalBand(p.goal_s_per_km!), "interval"), jog(`${recoveryMinutes(p)}m`)]),
        cd,
      );
    case "tempo":
      return join(wu, step("Tempo", `${p.block_min}m`, p.band_s_per_km!, "interval"), cd);
    case "time_trial":
      return join(wu, step("Time trial", `${p.distance_km}km`, TRIAL, "interval"), cd);
    case "race":
      return step("Race", "5km", goalBand((p.goal_s ?? RACE_GOAL_S) / 5), "interval");
    case "long":
      return step("Long run", `${p.minutes}m`, p.band_s_per_km ?? EASY_BAND);
    default: {
      const easy = step("Easy run", `${p.minutes}m`, EASY_BAND);
      if (!p.strides) return easy;
      return join(easy, repeat(p.strides, [step("Stride", "20s", STRIDE, "interval"), open("Walk or jog", "1m", "recovery")]));
    }
  }
}

const RUN_NUMBER: Partial<Record<PlannedSession["slot"], number>> = { quality_a: 1, quality_b: 2, easy: 3, long: 4 };

/** "W2 R1 - Intervals 6x600m", the way Louise names them on Garmin. Runs she adds keep her own name. */
export function watchName(s: PlannedSession): string {
  if (s.source === "manual") return title(s);
  const p = rx(s);
  const n = RUN_NUMBER[s.slot];
  const size =
    p.type === "interval"
      ? ` ${p.reps}x${p.rep_m}m`
      : p.type === "threshold"
        ? ` ${p.blocks}x${p.block_min}min`
        : p.type === "goal_pace"
          ? ` ${p.blocks}x${p.block_km}km`
          : p.type === "time_trial"
            ? ` ${p.distance_km}km`
            : p.type === "race"
              ? ""
              : ` ${p.type === "tempo" ? p.block_min : p.minutes}min`;
  return `W${s.week}${n ? ` R${n}` : ""} - ${title(s)}${size}`;
}

/** What gets saved on the intervals.icu calendar. */
export interface WatchEvent {
  external_id: string;
  category: "WORKOUT";
  type: "Run";
  start_date_local: string;
  name: string;
  description: string;
}

/** What intervals.icu says is on the calendar. */
export interface CalendarEvent {
  id: number | string;
  external_id?: string | null;
  start_date_local?: string | null;
  name?: string | null;
}

/** A short fingerprint, so a changed workout gets a new id. */
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function watchEvent(s: PlannedSession): WatchEvent {
  const name = watchName(s);
  const description = watchText(rx(s));
  return {
    external_id: `${PREFIX}${s.id}:${hash(`${s.date}|${name}|${description}`)}`,
    category: "WORKOUT",
    type: "Run",
    start_date_local: `${s.date}T00:00:00`,
    name,
    description,
  };
}

/** The dates the app looks after: today to the end of next week, the same days Louise can drag runs between. */
export function watchWindow(today: string): { from: string; to: string } {
  return { from: today < WATCH_FROM ? WATCH_FROM : today, to: addDays(mondayOf(today), 13) };
}

const sessionIdOf = (e: CalendarEvent): string | null =>
  e.external_id?.startsWith(PREFIX) ? e.external_id.slice(PREFIX.length, e.external_id.lastIndexOf(":")) : null;

/**
 * What to add and remove so the calendar matches the plan. A changed or moved run is added afresh and its old copy
 * removed, because editing one in place doesn't always reach Garmin. Only touches workouts the app made, or one with
 * the very same name on the very same day (a copy made by hand). Finished runs and past days are left alone.
 */
export function watchChanges(sessions: PlannedSession[], calendar: CalendarEvent[], today: string): { add: WatchEvent[]; remove: CalendarEvent[] } {
  const { from, to } = watchWindow(today);
  const wanted = sessions.filter((s) => s.status === "planned" && s.date >= from && s.date <= to);
  const done = new Set(sessions.filter((s) => s.status === "done").map((s) => s.id));
  const add: WatchEvent[] = [];
  const remove = new Set<CalendarEvent>();
  const kept = new Set<CalendarEvent>();

  for (const s of wanted) {
    const want = watchEvent(s);
    const same = calendar.find((e) => e.external_id === want.external_id && e.start_date_local?.slice(0, 10) === s.date);
    if (same) kept.add(same);
    else add.push(want);
    for (const e of calendar) {
      if (e === same) continue;
      const copy = !e.external_id && e.name === want.name && e.start_date_local?.slice(0, 10) === s.date;
      if (sessionIdOf(e) === s.id || copy) remove.add(e);
    }
  }
  // Runs that were deleted, or moved out of the window.
  for (const e of calendar) {
    const id = sessionIdOf(e);
    if (id && !kept.has(e) && !done.has(id) && (e.start_date_local ?? "") >= from) remove.add(e);
  }
  return { add, remove: [...remove] };
}
