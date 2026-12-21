// Table-driven tests for section 2 of docs/rules.md, using its bands and limits.
import { describe, expect, it } from "vitest";
import { driftOf, fadeOf, judgeEasy, judgeLong, judgeRep, judgeRepSession, judgeTempo, judgeTrial } from "./judging";

describe("rep verdict (interval band 265 to 275: window 262 to 277)", () => {
  it.each([
    [270, "on_target", false, false],
    [262, "on_target", false, false],
    [277, "on_target", false, false],
    [278, "slightly_off", false, false],
    [281, "slightly_off", false, false],
    [282, "miss", false, false],
    [261, "slightly_off", true, false],
    [259, "slightly_off", true, true],
  ])("%i s/km is %s", (pace, verdict, tooFast, overcooked) => {
    expect(judgeRep(pace, 265, 275)).toEqual({ pace, verdict, tooFast, overcooked });
  });

  it.each([
    [283, "on_target"],
    [277, "on_target"],
    [284, "slightly_off"],
    [276, "slightly_off"],
  ])("goal pace g = 280: %i s/km is %s", (pace, verdict) => {
    expect(judgeRep(pace, 280, 280, 3).verdict).toBe(verdict);
  });
});

describe("session verdict", () => {
  const band = { lo: 265, hi: 275 };
  it.each([
    ["Louise's week 1 run: all on target, no fade", [267, 269, 264, 268, 265], 5, "on_target"],
    ["4 of 5 on target, the last slightly off, fade 4", [275, 274, 270, 271, 278], 5, "on_target"],
    ["fade over 5 but under 10", [266, 266, 270, 271, 273], 5, "slightly_off"],
    ["two misses", [268, 284, 268, 285, 270], 5, "miss"],
    ["only 3 of 5 done", [268, 270, 269], 5, "slightly_off"],
    ["only 2 of 5 done", [268, 270], 5, "miss"],
  ])("%s", (_, paces, planned, verdict) => {
    expect(judgeRepSession({ paces, planned, ...band }).verdict).toBe(verdict);
  });

  it("fade is the last rep minus the average of the first two", () => {
    expect(fadeOf([267, 269, 264, 268, 265])).toBe(-3);
    expect(fadeOf([300])).toBeNull();
  });

  it("a fade over 10 is a miss", () => {
    expect(judgeRepSession({ paces: [264, 264, 270, 272, 276], planned: 5, ...band }).verdict).toBe("miss");
  });

  it("threshold is capped at slightly_off above 185bpm", () => {
    const r = judgeRepSession({ paces: [301, 303], planned: 2, lo: 298, hi: 305, threshold: true, workHr: 187 });
    expect(r).toMatchObject({ verdict: "slightly_off", hrCapped: true });
    expect(judgeRepSession({ paces: [301, 303], planned: 2, lo: 298, hi: 305, threshold: true, workHr: 180 }).verdict).toBe("on_target");
  });
});

describe("tempo", () => {
  it.each([
    [304, 15, "on_target"],
    [304, 13, "slightly_off"],
    [304, 11, "miss"],
    [315, 15, "miss"],
  ])("%i s/km for %i of 15min is %s", (pace, minutes, verdict) => {
    expect(judgeTempo({ pace, lo: 300, hi: 308, minutes, plannedMinutes: 15 }).verdict).toBe(verdict);
  });
});

describe("easy runs", () => {
  it.each([
    [350, 150, 30, "on_target"],
    [345, 155, 27, "on_target"],
    [350, 158, 30, "slightly_off"],
    [350, 161, 30, "miss"],
    [340, 150, 30, "slightly_off"],
    [330, 150, 30, "miss"],
    [350, 150, 25, "slightly_off"],
    [350, 150, 20, "miss"],
    [350, null, 30, "on_target"],
  ])("%i s/km at %s bpm for %i of 30min is %s", (pace, hr, minutes, verdict) => {
    expect(judgeEasy({ pace, hr, minutes, plannedMinutes: 30 }).verdict).toBe(verdict);
  });
});

describe("long runs", () => {
  it.each([
    [375, 150, 50, 4, "on_target"],
    [375, 150, 50, null, "on_target"],
    [375, 150, 50, 10, "slightly_off"],
    [375, 150, 50, 13, "miss"],
    [350, 150, 50, 4, "slightly_off"],
    [340, 150, 50, 4, "miss"],
    [375, 158, 50, 4, "slightly_off"],
    [375, 161, 50, 4, "miss"],
  ])("%i s/km at %i bpm, 50 of 50min, drift %s is %s", (pace, hr, minutes, drift, verdict) => {
    expect(judgeLong({ pace, hr, minutes, plannedMinutes: 50, drift }).verdict).toBe(verdict);
  });
});

describe("time trials", () => {
  it.each([
    [3.22, 3.22, 880, "on_target", true],
    [3.22, 3.25, 900, "on_target", false],
    [3.22, 3.22, 905, "slightly_off", false],
    [3.22, 3.22, 920, "miss", false],
    [5, 5, 1395, "on_target", true],
    [5, 5, 1415, "slightly_off", false],
    [5, 5, 1421, "miss", false],
  ])("%skm measured %skm in %is is %s", (target, measured, time, verdict, beat) => {
    expect(judgeTrial(target, measured, time)).toMatchObject({ verdict, beat });
  });

  it("a distance more than 3% out isn't a benchmark", () => {
    expect(judgeTrial(3.22, 3.5, 950)).toBeNull();
  });
});

describe("heart rate drift", () => {
  it("is the second half's average minus the first half's", () => {
    expect(driftOf([...Array(30).fill(140), ...Array(30).fill(148)])).toBe(8);
    expect(driftOf([150, 151])).toBeNull();
  });
});
