import { describe, expect, it } from "vitest";
import type { Activity } from "./types";
import { seedSessions } from "./plan";
import { kmBetween, weekCounts, weekKm } from "./week";

const run = (date: string, distance_km: number | null, planned_session_id: string | null = "x") =>
  ({ date, distance_km, planned_session_id }) as Activity;

describe("km run", () => {
  const runs = [
    run("2026-12-21", 8.3), // Monday, week 1
    run("2026-12-27", 10), // Sunday, week 1
    run("2026-12-28", 5), // Monday, week 2
    run("2026-12-22", 4, null), // saved unlinked ("Keep mine")
    run("2026-12-23", null), // no distance
  ];
  it("adds a week's runs, Monday to Sunday", () => {
    expect(weekKm(1, runs)).toBeCloseTo(18.3);
    expect(weekKm(2, runs)).toBe(5);
    expect(weekKm(3, runs)).toBe(0);
  });
  it("adds the whole plan", () => expect(kmBetween("2026-12-21", "2027-04-11", runs)).toBeCloseTo(23.3));
});

describe("weekCounts", () => {
  it("counts the race in week 16", () => {
    const plan = seedSessions();
    expect(weekCounts(16, plan, [])).toEqual({ done: 0, total: 3 });
    const allButRace = plan.map((s) => (s.slot === "race" ? s : { ...s, status: "done" as const }));
    expect(weekCounts(16, allButRace, [])).toEqual({ done: 2, total: 3 });
  });
});
