import { describe, expect, it } from "vitest";
import { progressSummary } from "./progress";
import type { Activity, Lap, PlannedSession } from "./types";

const lap = (distance_m: number, time_s: number, avg_hr: number): Lap => ({ distance_m, time_s, avg_pace_s_per_km: Math.round(time_s / (distance_m / 1000)), avg_hr, max_hr: null });

const session = (id: string, date: string, prescription: PlannedSession["prescription"], slot: PlannedSession["slot"] = "quality_a"): PlannedSession => ({
  id,
  week: 1,
  slot,
  date,
  planned_date: date,
  prescription,
  source: "plan",
  status: "done",
});
const activity = (s: PlannedSession, over: Partial<Activity>): Activity => ({
  id: `a-${s.id}`,
  date: s.date,
  distance_km: 8,
  time_s: 3000,
  avg_pace_s_per_km: 375,
  avg_hr: 150,
  max_hr: 180,
  laps: null,
  source: "garmin",
  external_id: `i-${s.id}`,
  planned_session_id: s.id,
  ...over,
});

const intervals = { type: "interval" as const, reps: 5, rep_m: 600, band_s_per_km: [265, 275] as [number, number], recovery: "400m easy jog" };
// Warm up, five reps with jogs, cool down. Rep time is the same for every rep.
const repLaps = (repTime: number, hr: number) => [
  lap(1800, 700, 140),
  ...Array.from({ length: 5 }, (_, i) => [lap(600, repTime, hr), ...(i < 4 ? [lap(400, 185, 158)] : [])]).flat(),
  lap(1500, 600, 160),
];

describe("Progress summary", () => {
  it("before week 5 it's settling in, but the rows fill in as soon as there's something to compare", () => {
    const w1 = session("w01-quality_a", "2026-12-21", intervals);
    const w2 = session("w02-quality_a", "2026-12-28", { ...intervals, reps: 6 });
    const r = progressSummary([w1, w2], [activity(w1, { laps: repLaps(162, 175) }), activity(w2, { laps: [lap(1800, 700, 140), ...Array.from({ length: 6 }, (_, i) => [lap(600, 160, 175), ...(i < 5 ? [lap(400, 185, 158)] : [])]).flat(), lap(1500, 600, 160)] })], "2026-12-29", 2);
    expect(r.word).toBe("Settling in");
    expect(r.rows[1]).toEqual({ name: "Intervals", sub: "600m reps, was 4:30/km", value: "4:27/km", trend: "improving" });
    expect(r.rows[0].value).toBe("–");
  });

  it("from week 5, two metrics improving is Improving, with a sentence on why", () => {
    const e1 = session("e1", "2026-12-15", { type: "easy", minutes: 30 }, "easy");
    const e2 = session("e2", "2027-01-20", { type: "easy", minutes: 30 }, "easy");
    const i1 = session("i1", "2026-12-21", intervals);
    const i2 = session("i2", "2027-01-25", intervals);
    const r = progressSummary(
      [e1, e2, i1, i2],
      [
        activity(e1, { avg_pace_s_per_km: 360, avg_hr: 150, time_s: 1800 }),
        activity(e2, { avg_pace_s_per_km: 350, avg_hr: 150, time_s: 1800 }),
        activity(i1, { laps: repLaps(163, 175) }),
        activity(i2, { laps: repLaps(160, 175) }),
      ],
      "2027-01-27",
      6,
    );
    expect(r.word).toBe("Improving");
    expect(r.why).toBe("Easy runs and intervals are both stronger than four weeks ago, and you’ve done 2 of 2 sessions.");
    expect(r.rows[0]).toMatchObject({ sub: "Faster at the same heart rate", value: "3%", trend: "improving" });
  });

  // One thing stronger, one slipped or steady: the verb follows the name, not the count.
  const easyRuns = (then: number, now: number): [PlannedSession, Activity][] =>
    [["e1", "2026-12-15", then] as const, ["e2", "2027-01-20", now] as const].map(([id, date, p]) => {
      const s = session(id, date, { type: "easy", minutes: 30 }, "easy");
      return [s, activity(s, { avg_pace_s_per_km: p, avg_hr: 150, time_s: 1800 })];
    });
  const intervalRuns = (then: number, now: number): [PlannedSession, Activity][] =>
    [["i1", "2026-12-21", then] as const, ["i2", "2027-01-25", now] as const].map(([id, date, t]) => {
      const s = session(id, date, intervals);
      return [s, activity(s, { laps: repLaps(t, 175) })];
    });
  const threshold = { type: "threshold" as const, blocks: 2, block_min: 8, band_s_per_km: [290, 300] as [number, number] };
  // Same pace, so heart rate decides.
  const thresholdRuns = (then: number, now: number): [PlannedSession, Activity][] =>
    [["t1", "2026-12-23", then] as const, ["t2", "2027-01-22", now] as const].map(([id, date, hr]) => {
      const s = session(id, date, threshold, "quality_b");
      const block = () => lap(1633, 480, hr);
      return [s, activity(s, { laps: [lap(1800, 700, 140), block(), lap(260, 120, 150), block(), lap(1500, 600, 150)] })];
    });

  it.each([
    ["one plural stronger, one plural slipped", [...easyRuns(360, 350), ...intervalRuns(160, 164)], "Easy runs are stronger, but intervals have slipped."],
    ["one plural stronger, the rest steady", [...easyRuns(360, 350), ...intervalRuns(162, 162)], "Easy runs are stronger than four weeks ago; the rest is about the same."],
    ["threshold stays singular when stronger", [...thresholdRuns(172, 165), ...easyRuns(350, 360)], "Threshold is stronger, but easy runs have slipped."],
    ["threshold stays singular when slipped", [...thresholdRuns(165, 172), ...easyRuns(360, 350)], "Easy runs are stronger, but threshold has slipped."],
  ])("words it properly: %s", (_, runs, why) => {
    const r = progressSummary(runs.map(([s]) => s), runs.map(([, a]) => a), "2027-01-27", 6);
    expect(r.word).toBe("Flat");
    expect(r.why).toBe(why);
  });

  it("from week 5 with little to compare, it says so", () => {
    expect(progressSummary([], [], "2027-01-27", 6)).toMatchObject({
      word: "Flat",
      why: "There aren’t enough runs to compare with four weeks ago yet. Keep logging them and this fills in.",
    });
  });
});
