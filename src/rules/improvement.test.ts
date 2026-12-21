// Table-driven tests for section 3 of docs/rules.md.
import { describe, expect, it } from "vitest";
import {
  adherence,
  driftFromLaps,
  easyEfficiency,
  efficiency,
  fiveKEquivalent,
  intervalQuality,
  longRunDrift,
  thresholdQuality,
  trialProgress,
  weeklyStatus,
  windows,
} from "./improvement";

const today = "2027-01-27";

describe("windows", () => {
  it("are the last 28 days and the 28 before", () => {
    expect(windows(today)).toEqual({ last: ["2026-12-31", "2027-01-27"], before: ["2026-12-03", "2026-12-30"] });
  });
});

describe("3.1 trial progress", () => {
  it("the 3.22km trial of 15:07 is a 24:06 5K", () => {
    expect(Math.round(fiveKEquivalent(3.22, 907))).toBe(1446);
  });
  it.each([
    [880, "improving"],
    [905, "flat"],
    [912, "declining"],
  ])("week 6 trial in %is against 15:07 is %s", (time_s, trend) => {
    expect(trialProgress([{ date: "2027-01-27", km: 3.22, time_s }], today)?.trend).toBe(trend);
  });
  it("needs a trial in the last 4 weeks", () => {
    expect(trialProgress([], today)).toBeNull();
  });
});

describe("3.2 easy-run efficiency", () => {
  it("6:00/km at 150bpm is 1.11", () => {
    expect(efficiency(360, 150)).toBeCloseTo(1.111, 3);
  });
  const run = (date: string, pace: number, hr: number | null = 150, minutes = 30) => ({ date, pace, hr, minutes });
  it.each([
    ["2% better", [run("2026-12-10", 360), run("2027-01-10", 352)], "improving"],
    ["about the same", [run("2026-12-10", 360), run("2027-01-10", 358)], "flat"],
    ["2% worse", [run("2026-12-10", 360), run("2027-01-10", 368)], "declining"],
  ])("%s", (_, runs, trend) => {
    expect(easyEfficiency(runs, today)?.trend).toBe(trend);
  });
  it("leaves out short runs and heart rates outside 135 to 155", () => {
    const runs = [run("2026-12-10", 360), run("2027-01-10", 330, 160), run("2027-01-12", 330, 150, 20), run("2027-01-14", 300, null)];
    expect(easyEfficiency(runs, today)).toBeNull();
  });
});

describe("3.3 interval quality", () => {
  const s = (date: string, pace: number, hr: number | null, fade: number | null = 0, rep_m = 600) => ({ date, rep_m, pace, hr, fade });
  it.each([
    ["2 s/km faster at the same heart rate", [s("2026-12-21", 271, 175), s("2027-01-25", 269, 175)], "improving"],
    ["the same pace, 3bpm lower", [s("2026-12-21", 271, 175), s("2027-01-25", 270, 172)], "improving"],
    ["faster but heart rate up", [s("2026-12-21", 271, 175), s("2027-01-25", 268, 178)], "flat"],
    ["faster but fading more", [s("2026-12-21", 271, 175, 0), s("2027-01-25", 268, 175, 2)], "flat"],
    ["2 s/km slower", [s("2026-12-21", 271, 175), s("2027-01-25", 273, 175)], "declining"],
    ["fade up 3", [s("2026-12-21", 271, 175, 0), s("2027-01-25", 270, 175, 3)], "declining"],
  ])("%s", (_, sessions, trend) => {
    expect(intervalQuality(sessions, today)?.trend).toBe(trend);
  });
  it("compares only the same rep distance", () => {
    expect(intervalQuality([s("2026-12-21", 271, 175), s("2027-01-25", 269, 175, 0, 1000)], today)).toBeNull();
  });
});

describe("3.4 threshold quality", () => {
  const b = (date: string, pace: number, hr: number) => ({ date, pace, hr });
  it.each([
    ["3bpm lower at the same pace", [b("2026-12-23", 302, 170), b("2027-01-20", 300, 167)], "improving"],
    ["3bpm higher at the same pace", [b("2026-12-23", 302, 170), b("2027-01-20", 303, 173)], "declining"],
    ["3 s/km faster at a similar heart rate", [b("2026-12-23", 306, 170), b("2027-01-20", 302, 171)], "improving"],
    ["no real change", [b("2026-12-23", 302, 170), b("2027-01-20", 302, 171)], "flat"],
  ])("%s", (_, sessions, trend) => {
    expect(thresholdQuality(sessions, today)?.trend).toBe(trend);
  });
});

describe("3.5 long-run drift", () => {
  it.each([
    [8, 5, "improving"],
    [8, 7, "flat"],
    [5, 8, "declining"],
  ])("drift %i then %i is %s", (was, now, trend) => {
    expect(longRunDrift([{ date: "2026-12-27", drift: was }, { date: "2027-01-24", drift: now }], today)?.trend).toBe(trend);
  });
  it("from laps: second half minus first half, split by time", () => {
    expect(driftFromLaps([{ time_s: 600, avg_hr: 140 }, { time_s: 600, avg_hr: 146 }])).toBe(6);
    expect(driftFromLaps([{ time_s: 900, avg_hr: 140 }, { time_s: 300, avg_hr: 152 }])).toBe(6);
    expect(driftFromLaps([{ time_s: 600, avg_hr: null }, { time_s: 600, avg_hr: 146 }])).toBeNull();
  });
});

describe("3.6 adherence", () => {
  it.each([
    [14, 16, "good"],
    [12, 16, "watch"],
    [11, 16, "poor"],
    [0, 0, null],
  ])("%i of %i is %s", (done, due, rating) => {
    expect(adherence(done, due)).toBe(rating);
  });
});

describe("weekly status", () => {
  it.each([
    [4, ["improving", "improving"], "settling"],
    [5, ["improving", "improving", "flat"], "improving"],
    [5, ["improving", "improving", "declining"], "flat"],
    [5, ["improving", null, null], "flat"],
    [5, ["declining", "declining", "improving"], "declining"],
  ] as const)("week %i with %j is %s", (week, trends, status) => {
    expect(weeklyStatus(week, [...trends])).toBe(status);
  });
});
