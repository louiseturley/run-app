// Rule 1.8 end to end, with made-up runs on the real 16-week plan (nothing is saved).
import { describe, expect, it } from "vitest";
import { adjustedFor, newChanges, qualityRuns, reviewsDue, sessionsToAdjust, summaryOf } from "./adapt";
import { seedSessions } from "./plan";
import type { Activity, Lap, PlannedSession } from "./types";

const lap = (distance_m: number, pace: number): Lap => ({ distance_m, time_s: Math.round((distance_m / 1000) * pace), avg_pace_s_per_km: pace, avg_hr: 160, max_hr: 175 });

/** Warm up, the reps with 400m jogs between, cool down. */
function intervalLaps(rep_m: number, paces: number[]): Lap[] {
  const laps: Lap[] = [lap(2000, 375)];
  paces.forEach((p, i) => {
    if (i) laps.push(lap(400, 420));
    laps.push(lap(rep_m, p));
  });
  laps.push(lap(1600, 375));
  return laps;
}

/** Ticks the week's intervals with a Garmin run at these paces. */
function ranIntervals(all: PlannedSession[], week: number, paces: number[]): { sessions: PlannedSession[]; activity: Activity } {
  const s = all.find((x) => x.week === week && x.slot === "quality_a")!;
  const activity: Activity = {
    id: `a${week}`,
    date: s.date,
    distance_km: 6,
    time_s: 1800,
    avg_pace_s_per_km: 300,
    avg_hr: 155,
    max_hr: 178,
    laps: intervalLaps(s.prescription.rep_m!, paces),
    source: "garmin",
    external_id: `i${week}`,
    planned_session_id: s.id,
  };
  return { sessions: all.map((x) => (x.id === s.id ? { ...x, status: "done" } : x)), activity };
}

describe("reviews due", () => {
  it("none before the first Sunday night", () => {
    expect(reviewsDue("2026-12-21", 9)).toEqual([]);
    expect(reviewsDue("2026-12-27", 20)).toEqual([]);
  });
  it("Sunday from 9pm: week 1's review, changing from week 3", () => {
    expect(reviewsDue("2026-12-27", 21)).toEqual([{ review_date: "2026-12-27", from_week: 3 }]);
  });
  it("opened late: never this week", () => {
    expect(reviewsDue("2027-01-05", 8)).toEqual([
      { review_date: "2026-12-27", from_week: 4 },
      { review_date: "2027-01-03", from_week: 4 },
    ]);
  });
});

describe("speed-up with made-up runs", () => {
  const plan = seedSessions();
  const w1 = ranIntervals(plan, 1, [255, 256, 255, 256, 255]);
  const w2 = ranIntervals(w1.sessions, 2, [256, 255, 256, 255, 256, 256]);
  const sessions = w2.sessions;
  const activities = [w1.activity, w2.activity];

  it("reads the reps from the laps", () => {
    expect(qualityRuns(sessions, activities).map((r) => [r.date, r.paces.length, r.lo])).toEqual([
      ["2026-12-21", 5, 265],
      ["2026-12-28", 6, 265],
    ]);
  });

  it("two big wins: intervals 3secs/km faster from week 4, decided Sun 3 Jan", () => {
    const fresh = newChanges(sessions, activities, [], "2027-01-03", 21);
    expect(fresh.map((c) => [c.type, c.review_date, c.from_week, c.shift_s_per_km])).toEqual([["interval", "2027-01-03", 4, 3]]);
    expect(summaryOf(fresh[0])).toBe("Intervals 3secs/km faster from week 4: the last two averaged 4:15 and 4:16/km against 4:25/km.");

    const updates = sessionsToAdjust(sessions, fresh, "2027-01-03");
    const weeks = updates.map((u) => sessions.find((s) => s.id === u.id)!.week);
    expect(Math.min(...weeks)).toBe(4);
    expect(updates.every((u) => u.adjusted?.type === "interval")).toBe(true);
    const w4 = updates.find((u) => sessions.find((s) => s.id === u.id)!.week === 4)!;
    expect(w4.adjusted!.band_s_per_km).toEqual([262, 272]);
    // The week 16 sharpener, threshold, easy and long runs stay as planned.
    expect(weeks).not.toContain(16);
  });

  it("logged already: nothing new", () => {
    const fresh = newChanges(sessions, activities, [], "2027-01-03", 21);
    expect(newChanges(sessions, activities, fresh, "2027-01-04", 8)).toEqual([]);
  });

  it("on target but not by a lot: no change", () => {
    const ok = ranIntervals(ranIntervals(plan, 1, [266, 268, 270, 269, 270]).sessions, 2, [260, 260, 260, 260, 260, 260]);
    expect(newChanges(ok.sessions, [ranIntervals(plan, 1, [266, 268, 270, 269, 270]).activity, ok.activity], [], "2027-01-03", 21)).toEqual([]);
  });

  it("a session typed in by hand has no laps, so it doesn't count", () => {
    const manual = { ...w2.activity, source: "manual" as const, laps: null };
    expect(newChanges(sessions, [w1.activity, manual], [], "2027-01-03", 21)).toEqual([]);
  });

  it("a run Louise added herself never changes", () => {
    const mine: PlannedSession = { ...plan.find((s) => s.week === 5 && s.slot === "quality_a")!, source: "manual" };
    expect(adjustedFor(mine, newChanges(sessions, activities, [], "2027-01-03", 21))).toBeNull();
  });
});
