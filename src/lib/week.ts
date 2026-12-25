// Grouping sessions by day and week.
import { addDays } from "./dates";
import { weekEnd, weekOf, weekStart } from "./plan";
import type { Activity, GymSession, PlannedSession } from "./types";

const SLOT_ORDER = ["quality_a", "quality_b", "easy", "long", "manual", "race"];

export function byDayOrder(a: PlannedSession, b: PlannedSession): number {
  return a.date.localeCompare(b.date) || SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot);
}

export interface Day {
  date: string;
  runs: PlannedSession[];
  gyms: GymSession[];
}

export function daysOfWeek(week: number, sessions: PlannedSession[], gyms: GymSession[]): Day[] {
  const start = weekStart(week);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return {
      date,
      runs: sessions.filter((s) => s.date === date).sort(byDayOrder),
      gyms: gyms.filter((g) => g.date === date),
    };
  });
}

/** Km run between two dates. Runs saved unlinked ("Keep mine") would count twice, so they're left out. */
export function kmBetween(start: string, end: string, activities: Activity[]): number {
  return activities
    .filter((a) => a.planned_session_id && a.date >= start && a.date <= end)
    .reduce((sum, a) => sum + (a.distance_km ?? 0), 0);
}

/** Km run in a plan week. Home, Plan and Progress all use this, so they always agree. */
export function weekKm(week: number, activities: Activity[]): number {
  return kmBetween(weekStart(week), weekEnd(week), activities);
}

/** Workouts done and planned in a week, by their current date: runs, gym and the race. Home and Plan both use this. */
export function weekCounts(week: number, sessions: PlannedSession[], gyms: GymSession[]) {
  const runs = sessions.filter((s) => weekOf(s.date) === week);
  const gym = gyms.filter((g) => weekOf(g.date) === week);
  return {
    done: runs.filter((s) => s.status === "done").length + gym.filter((g) => g.done).length,
    total: runs.length + gym.length,
  };
}

export type Item = { kind: "run"; run: PlannedSession } | { kind: "gym"; gym: GymSession };

export function itemDone(i: Item): boolean {
  return i.kind === "run" ? i.run.status === "done" : i.gym.done;
}

export function itemDate(i: Item): string {
  return i.kind === "run" ? i.run.date : i.gym.date;
}
