// Rule 1.8 end to end, with made-up runs on the real 16-week plan (nothing is saved).
import { describe, expect, it } from "vitest";
import { adjustedFor, newChanges, newTrialChange, qualityRuns, reviewsDue, sessionsToAdjust, summaryOf, trialSummary } from "./adapt";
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

describe("week 6 time trial (rule 1.23) with made-up results", () => {
  const plan = seedSessions();
  /** The week 6 trial, ticked, with a Garmin run of these laps (warm up and cool down around them). */
  function ranTrial(trialLaps: Lap[]) {
    const s = plan.find((x) => x.id === "w06-quality_b")!;
    const sessions = plan.map((x) => (x.id === s.id ? { ...x, status: "done" as const } : x));
    const activity: Activity = {
      id: "t6",
      date: s.date,
      distance_km: 6,
      time_s: 2400,
      avg_pace_s_per_km: 330,
      avg_hr: 160,
      max_hr: 185,
      laps: [lap(2000, 375), ...trialLaps, lap(1500, 380)],
      source: "garmin",
      external_id: "t6",
      planned_session_id: s.id,
    };
    return { sessions, activities: [activity] };
  }
  const oneLap = (time_s: number): Lap => ({ distance_m: 3220, time_s, avg_pace_s_per_km: Math.round(time_s / 3.22), avg_hr: 175, max_hr: 185 });
  const decide = (laps: Lap[]) => {
    const r = ranTrial(laps);
    const t = newTrialChange(r.sessions, r.activities, null)!;
    const after = (id: string) => adjustedFor(plan.find((x) => x.id === id)!, [], t) ?? plan.find((x) => x.id === id)!.prescription;
    return { t, after };
  };

  it("not run yet: nothing decided", () => {
    expect(newTrialChange(plan, [], null)).toBeNull();
  });

  it("14:40: interval and threshold paces 3secs/km faster from week 7, not before", () => {
    const { t, after } = decide([oneLap(880)]);
    expect(t).toMatchObject({ outcome: "faster", time_s: 880, split_s_per_km: null });
    expect(after("w05-quality_a").band_s_per_km).toEqual([268, 278]);
    expect(after("w07-quality_a").band_s_per_km).toEqual([265, 275]);
    expect(after("w07-quality_b").band_s_per_km).toEqual([297, 305]);
    expect(after("w14-quality_b").goal_s_per_km).toBe(276);
    expect(trialSummary(t)).toBe("Week 6 time trial 14:40: interval and threshold paces 3secs/km faster from week 7.");
  });

  it("14:55: no change", () => {
    const { t, after } = decide([oneLap(895)]);
    expect(t.outcome).toBe("no_change");
    expect(after("w07-quality_a")).toEqual(plan.find((x) => x.id === "w07-quality_a")!.prescription);
  });

  it("15:05: week 7 is 5×1000m and a 20min tempo", () => {
    const { t, after } = decide([oneLap(905)]);
    expect(t.outcome).toBe("hold");
    expect(after("w07-quality_a").reps).toBe(5);
    expect(after("w07-quality_b").block_min).toBe(20);
    expect(after("w08-quality_a").reps).toBe(4);
  });

  it("15:30 in one lap: weeks 7 and 8 repeat 5 and 6 (with a retest), slower; weeks 8 and 12 are dropped", () => {
    const { t, after } = decide([oneLap(930)]);
    expect(t.outcome).toBe("slow");
    expect(after("w07-quality_a")).toMatchObject({ reps: 5, rep_m: 1000, band_s_per_km: [271, 281] });
    expect(after("w07-quality_b")).toMatchObject({ type: "threshold", blocks: 3, block_min: 10, band_s_per_km: [301, 308] });
    expect(after("w07-long").minutes).toBe(70);
    expect(after("w08-quality_b")).toMatchObject({ type: "time_trial", distance_km: 3.22 });
    expect(after("w08-quality_a")).toMatchObject({ reps: 5, rep_m: 600, note: "light", band_s_per_km: [268, 278] });
    expect(after("w09-quality_a")).toMatchObject({ reps: 6, rep_m: 1000, band_s_per_km: [268, 278] });
    expect(after("w10-quality_a")).toMatchObject({ reps: 5, rep_m: 1200 });
    expect(after("w12-quality_b")).toMatchObject({ type: "goal_pace", blocks: 3, block_km: 1.6 });
    expect(after("w13-quality_b").type).toBe("time_trial");
    expect(after("w16-race").type).toBe("race");
  });

  it("15:30 auto-lapped every km, with a big fade: the fade explains it, so no change", () => {
    const km = (distance_m: number, pace: number): Lap => ({ distance_m, time_s: Math.round((distance_m / 1000) * pace), avg_pace_s_per_km: pace, avg_hr: 175, max_hr: 185 });
    const { t, after } = decide([km(1000, 275), km(1000, 290), km(1000, 300), km(220, 305)]);
    expect(t.outcome).toBe("slow_with_cause");
    expect(t.split_s_per_km).toBeGreaterThan(8);
    expect(after("w07-quality_a")).toEqual(plan.find((x) => x.id === "w07-quality_a")!.prescription);
  });

  it("already decided: not again", () => {
    const { t } = decide([oneLap(880)]);
    const r = ranTrial([oneLap(930)]);
    expect(newTrialChange(r.sessions, r.activities, t)).toBeNull();
  });
});
