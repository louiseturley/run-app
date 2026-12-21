// Table-driven tests for rule 1.8 (weekly speed-up) and limits 4.11 and 4.12, using the doc's example.
import { describe, expect, it } from "vitest";
import { beatByALot, offsetFor, shiftBand, speedup, splitOf, week6Trial, type QualityRun, type SpeedChange } from "./adaptation";

const run = (date: string, paces: number[], extra: Partial<QualityRun> = {}): QualityRun => ({ date, type: "interval", paces, lo: 265, share: 1, ...extra });

describe("beat by a lot (band 265 to 275)", () => {
  it.each([
    ["mean 255: 10 faster", [255, 255, 256, 254, 255], true],
    ["mean 257: exactly 8 faster", [257, 257, 257, 257, 257], true],
    ["mean 258: only 7 faster", [258, 258, 258, 258, 258], false],
    ["on target, not faster", [268, 270, 269, 270, 271], false],
    ["fast but faded 6", [252, 252, 255, 256, 258], false],
    ["faded 5 is fine", [252, 252, 254, 255, 257], true],
  ])("%s", (_, paces, expected) => {
    expect(beatByALot(run("2027-01-04", paces as number[]))).toBe(expected);
  });

  it("needs 80% of the reps done", () => {
    expect(beatByALot(run("2027-01-04", [255, 255, 255], { share: 0.6 }))).toBe(false);
    expect(beatByALot(run("2027-01-04", [255, 255, 255, 255], { share: 0.8 }))).toBe(true);
  });

  it("a tempo is one block and needs 90% of its minutes", () => {
    const tempo = (share: number) => run("2027-01-07", [290], { type: "threshold", lo: 300, share, tempo: true });
    expect(beatByALot(tempo(1))).toBe(true);
    expect(beatByALot(tempo(0.85))).toBe(false);
  });
});

describe("rule 1.8 at a Sunday review", () => {
  const sun = "2027-01-10"; // end of week 3
  it("the doc's example: 4:15 and 4:16 against 4:25 makes intervals 3 s/km faster from week 5", () => {
    const c = speedup("interval", [run("2026-12-28", [255, 255]), run("2027-01-04", [256, 256])], sun, [], 5);
    expect(c).toEqual({
      type: "interval",
      review_date: sun,
      from_week: 5,
      shift_s_per_km: 3,
      runs: [
        { date: "2026-12-28", mean_s_per_km: 255, band_lo: 265 },
        { date: "2027-01-04", mean_s_per_km: 256, band_lo: 265 },
      ],
    });
  });

  it("only the last two count: an older fast one doesn't help", () => {
    const runs = [run("2026-12-21", [255]), run("2026-12-28", [270]), run("2027-01-04", [255])];
    expect(speedup("interval", runs, sun, [], 5)).toBeNull();
  });

  it("one fast session isn't enough", () => {
    expect(speedup("interval", [run("2027-01-04", [255])], sun, [], 5)).toBeNull();
  });

  it("runs after the review don't count", () => {
    expect(speedup("interval", [run("2027-01-04", [255]), run("2027-01-11", [255])], sun, [], 5)).toBeNull();
  });

  it("threshold and tempo count together; intervals don't count for threshold", () => {
    const runs = [run("2027-01-06", [288, 289], { type: "threshold", lo: 298 }), run("2027-01-07", [288], { type: "threshold", lo: 300, tempo: true }), run("2027-01-08", [250])];
    expect(speedup("threshold", runs, sun, [], 5)?.shift_s_per_km).toBe(3);
  });

  const earlier = (date: string, type: SpeedChange["type"] = "interval", shift = 3): SpeedChange => ({ type, review_date: date, from_week: 1, shift_s_per_km: shift, runs: [] });

  it("at most once every 14 days, with two new sessions since the last change", () => {
    const runs = [run("2027-01-04", [255]), run("2027-01-11", [255]), run("2027-01-14", [255])];
    expect(speedup("interval", runs, "2027-01-17", [earlier("2027-01-10")], 6)).toBeNull();
    expect(speedup("interval", runs, "2027-01-24", [earlier("2027-01-10")], 7)).not.toBeNull();
    expect(speedup("interval", runs.slice(0, 2), "2027-01-24", [earlier("2027-01-10")], 7)).toBeNull();
  });

  it("a change for the other type doesn't hold this one back", () => {
    const runs = [run("2027-01-04", [255]), run("2027-01-06", [255])];
    expect(speedup("interval", runs, sun, [earlier("2027-01-03", "threshold")], 5)).not.toBeNull();
  });

  it("stops at 6 s/km in total for intervals and 9 for threshold (limit 4.12)", () => {
    const runs = [run("2027-02-01", [250]), run("2027-02-03", [250])];
    expect(speedup("interval", runs, "2027-02-07", [earlier("2026-12-27"), earlier("2027-01-10")], 9)).toBeNull();
    const th = runs.map((r) => ({ ...r, type: "threshold" as const, lo: 298, paces: [285] }));
    const two = [earlier("2026-12-27", "threshold"), earlier("2027-01-10", "threshold")];
    expect(speedup("threshold", th, "2027-02-07", two, 9)?.shift_s_per_km).toBe(3);
    expect(speedup("threshold", th, "2027-02-07", [...two, earlier("2027-01-24", "threshold")], 9)).toBeNull();
  });
});

describe("applying changes", () => {
  const changes: SpeedChange[] = [
    { type: "interval", review_date: "2027-01-10", from_week: 5, shift_s_per_km: 3, runs: [] },
    { type: "interval", review_date: "2027-01-24", from_week: 7, shift_s_per_km: 3, runs: [] },
  ];
  it.each([
    [4, 0],
    [5, 3],
    [6, 3],
    [7, 6],
    [16, 6],
  ])("intervals in week %i are %i s/km faster", (week, offset) => {
    expect(offsetFor("interval", week, changes)).toBe(offset);
    expect(offsetFor("threshold", week, changes)).toBe(0);
  });

  it.each([
    [[265, 275], "interval", 3, [262, 272]],
    [[265, 275], "interval", 6, [260, 270]],
    [[268, 278], "interval", 6, [262, 272]],
    [[298, 305], "threshold", 9, [290, 297]],
    [[300, 308], "threshold", 9, [291, 299]],
    [[265, 275], "interval", 0, [265, 275]],
  ])("%j %s, %i faster, is %j (never past the 4.11 cap)", (band, type, offset, expected) => {
    expect(shiftBand(band as [number, number], type as "interval", offset as number)).toEqual(expected);
  });
});

describe("rule 1.23: the week 6 time trial (3.22km)", () => {
  it.each([
    [870, null, "faster"],
    [885, null, "faster"],
    [886, null, "no_change"],
    [900, null, "no_change"],
    [901, null, "hold"],
    [912, null, "hold"],
    [913, null, "slow"],
    [930, 5, "slow"],
    [930, 8, "slow"],
    [930, 9, "slow_with_cause"],
    [910, 20, "hold"],
  ])("%i secs with a split of %s is %s", (time, split, outcome) => {
    expect(week6Trial(time, split)).toBe(outcome);
  });

  it("works out the split from laps, even when a lap crosses halfway", () => {
    // 1km in 4:30, 1km in 4:40, 1.22km at 4:50/km: the second half is slower.
    const laps = [
      { distance_m: 1000, time_s: 270 },
      { distance_m: 1000, time_s: 280 },
      { distance_m: 1220, time_s: 354 },
    ];
    expect(splitOf(laps)).toBe(14);
    expect(splitOf([{ distance_m: 3220, time_s: 900 }])).toBeNull();
    expect(splitOf([{ distance_m: 1610, time_s: 450 }, { distance_m: 1610, time_s: 450 }])).toBe(0);
  });

  it("a quick trial counts towards the 4.12 limit with the weekly speed-up", () => {
    const runs = [run("2027-02-01", [250]), run("2027-02-03", [250])];
    const one: SpeedChange = { type: "interval", review_date: "2027-01-10", from_week: 5, shift_s_per_km: 3, runs: [] };
    expect(speedup("interval", runs, "2027-02-07", [one], 9, 3)).toBeNull();
    expect(offsetFor("interval", 9, [one], 3)).toBe(6);
  });

  it("a slow trial moves bands slower", () => {
    expect(shiftBand([268, 278], "interval", -3)).toEqual([271, 281]);
  });
});
