// Reads data/plan.json and turns it into planned sessions.
import planJson from "@data/plan.json";
import { addDays, daysBetween } from "./dates";
import type { GymSession, PlannedSession, Prescription, Slot } from "./types";

export type Phase = "foundation" | "build" | "specific" | "down" | "taper" | "race";

interface PlanWeek {
  week: number;
  starts: string;
  phase: Phase;
  approx_km: number;
  quality_a: Prescription | null;
  quality_b: Prescription | null;
  easy: { minutes: number; strides: number } | null;
  long: { minutes: number; band_s_per_km: [number, number] } | null;
  default_days: Partial<Record<"quality_a" | "quality_b" | "easy" | "long", string>>;
  race?: { date_options: string[]; goal: string; goal_s: number };
}

export const plan = planJson as unknown as {
  start: string;
  warmup_min: number;
  cooldown_min: number;
  easy_band_s_per_km: [number, number];
  goal_5k: string;
  weeks: PlanWeek[];
};

export const WEEKS = plan.weeks;
export const PLAN_START = plan.start;
export const TOTAL_WEEKS = WEEKS.length;
export const EASY_BAND = plan.easy_band_s_per_km;
export const WARMUP_MIN = plan.warmup_min;
export const COOLDOWN_MIN = plan.cooldown_min;

const race = WEEKS[WEEKS.length - 1].race!;
export const RACE_DATE_OPTIONS = race.date_options;
// The race day isn't decided yet (Sat 10 or Sun 11 Apr). Saturday is shown until Settings lets Louise pick.
export const RACE_DATE = race.date_options[0];
export const RACE_GOAL_S = race.goal_s;

export function weekStart(week: number): string {
  return addDays(PLAN_START, (week - 1) * 7);
}

export function weekEnd(week: number): string {
  return addDays(weekStart(week), 6);
}

/** Plan week for a date. Before the plan starts this is week 1; after it ends, week 16. */
export function weekOf(date: string): number {
  const w = Math.floor(daysBetween(PLAN_START, date) / 7) + 1;
  return Math.min(Math.max(w, 1), TOTAL_WEEKS);
}

export function phaseOf(week: number): Phase {
  return WEEKS[week - 1].phase;
}

export const PHASE_LABEL: Record<Phase, string> = {
  foundation: "Foundation",
  build: "Build",
  specific: "Specific",
  down: "Down week",
  taper: "Taper",
  race: "Race week",
};

/** One planned session per run in plan.json, plus the race. */
export function seedSessions(): PlannedSession[] {
  const out: PlannedSession[] = [];
  for (const w of WEEKS) {
    const add = (slot: Slot, date: string | undefined, p: Prescription | null) => {
      if (!p || !date) return;
      out.push({
        id: `w${String(w.week).padStart(2, "0")}-${slot}`,
        week: w.week,
        slot,
        date,
        planned_date: date,
        prescription: p,
        source: "plan",
        status: "planned",
      });
    };
    add("quality_a", w.default_days.quality_a, w.quality_a);
    add("quality_b", w.default_days.quality_b, w.quality_b);
    add("easy", w.default_days.easy, w.easy ? { type: "easy", ...w.easy } : null);
    add("long", w.default_days.long, w.long ? { type: "long", ...w.long } : null);
    if (w.race) {
      add("race", RACE_DATE, { type: "race", distance_km: 5, goal_s: w.race.goal_s });
    }
  }
  return out;
}

/** Week 1 starts with the two gym sessions from the designs. Louise adds the rest herself. */
export function seedGym(): GymSession[] {
  return [
    { id: "gym-w01-tue", name: "Back & biceps", date: addDays(PLAN_START, 1), done: false, legs_heavy: false },
    { id: "gym-w01-thu", name: "Shoulders, chest, triceps", date: addDays(PLAN_START, 3), done: false, legs_heavy: false },
  ];
}
