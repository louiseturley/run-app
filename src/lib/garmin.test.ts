import { describe, expect, it } from "vitest";
import { actualRows, candidates, fitEasy, fitLaps, hardLaps, laterFinds, needsSplitsTip, parseKm, parsePace, recoveriesRow, repCheck, splitNote } from "./garmin";
import { seedSessions } from "./plan";
import { toHrTrace, toLap, toRun } from "./server/intervals";
import type { Activity, GarminRun, Lap, PlannedSession } from "./types";

const threshold: PlannedSession = {
  id: "w01-quality_b",
  week: 1,
  slot: "quality_b",
  date: "2026-12-23",
  planned_date: "2026-12-23",
  prescription: { type: "threshold", blocks: 2, block_min: 8, band_s_per_km: [298, 305], recovery: "2 min easy jog" },
  source: "plan",
  status: "planned",
};

const intervals: PlannedSession = {
  ...threshold,
  id: "w01-quality_a",
  slot: "quality_a",
  date: "2026-12-21",
  prescription: { type: "interval", reps: 5, rep_m: 600, band_s_per_km: [265, 275], recovery: "400 m easy jog" },
};

const easy: PlannedSession = { ...threshold, id: "w01-easy", slot: "easy", prescription: { type: "easy", minutes: 30, strides: 4 } };

const run = (id: string, date: string, distance_km: number): GarminRun => ({
  external_id: id,
  date,
  start_time: "6:42 pm",
  distance_km,
  time_s: Math.round(distance_km * 324),
  avg_pace_s_per_km: 324,
  avg_hr: 150,
  max_hr: 170,
});

const lap = (distance_m: number, time_s: number): Lap => ({
  distance_m,
  time_s,
  avg_pace_s_per_km: Math.round(time_s / (distance_m / 1000)),
  avg_hr: null,
  max_hr: null,
});

const activity = (over: Partial<Activity>): Activity => ({
  id: "a1",
  date: "2026-12-23",
  distance_km: 7.1,
  time_s: 2300,
  avg_pace_s_per_km: 324,
  avg_hr: null,
  max_hr: null,
  laps: null,
  source: "manual",
  external_id: null,
  planned_session_id: threshold.id,
  ...over,
});

// Threshold 2×8min, run as a watch workout: warm up, block, jog, block, cool down.
const thresholdLaps = [lap(2000, 720), lap(1590, 480), lap(330, 120), lap(1580, 480), lap(1600, 600)];

describe("candidates", () => {
  it("only offers runs on the session's day, closest to the planned distance first", () => {
    const runs = [run("a", "2026-12-23", 3), run("b", "2026-12-23", 7.5), run("c", "2026-12-22", 7.4)];
    expect(candidates(threshold, runs, []).map((r) => r.external_id)).toEqual(["b", "a"]);
  });

  it("leaves out a run already saved against another session", () => {
    const runs = [run("a", "2026-12-23", 7)];
    const taken = activity({ source: "garmin", external_id: "a", planned_session_id: "w01-easy" });
    expect(candidates(threshold, runs, [taken])).toEqual([]);
  });

  it("still offers a run set aside with Keep mine, if the session is ticked again", () => {
    const runs = [run("a", "2026-12-23", 7)];
    const setAside = activity({ source: "garmin", external_id: "a", planned_session_id: null });
    expect(candidates(threshold, runs, [setAside])).toHaveLength(1);
  });
});

describe("laterFinds", () => {
  it("offers a Garmin run for a day entered by hand", () => {
    const runs = [run("a", "2026-12-23", 7.1)];
    expect(laterFinds(threshold, runs, [activity({})])).toHaveLength(1);
  });

  it("doesn't offer it again once kept or set aside", () => {
    const runs = [run("a", "2026-12-23", 7.1)];
    const setAside = activity({ id: "garmin-a", source: "garmin", external_id: "a", planned_session_id: null });
    expect(laterFinds(threshold, runs, [activity({}), setAside])).toEqual([]);
  });
});

describe("fitLaps", () => {
  it("reads reps from a watch workout's laps", () => {
    const fit = fitLaps(threshold.prescription, thresholdLaps);
    expect(fit.roles).toEqual(["wu", "work", "rec", "work", "cd"]);
    expect(fit.work.map((l) => l.time_s)).toEqual([480, 480]);
  });

  it("also reads the layout with a jog after the last rep", () => {
    const laps = [lap(2000, 720), lap(1590, 480), lap(330, 120), lap(1580, 480), lap(330, 120), lap(1600, 600)];
    expect(fitLaps(threshold.prescription, laps).work).toHaveLength(2);
  });

  it("spots 600m reps among auto laps by distance and pace", () => {
    const laps = [lap(1000, 370), lap(1000, 365), lap(600, 162), lap(400, 150), lap(600, 163), lap(400, 152), lap(600, 161), lap(1000, 380)];
    const fit = fitLaps(intervals.prescription, laps);
    expect(fit.roles).toBeNull();
    expect(fit.work.map((l) => l.time_s)).toEqual([162, 163, 161]);
  });

  // Louise's real week 1 intervals (21 Dec 2026): a watch workout whose warm up and cool down auto-lapped
  // every km, with a stray lap button press in each, and a jog after the last rep.
  const realLaps: Lap[] = [
    [1002, 388, 387, 135], [2, 1, 431, 147], [843, 333, 395, 145],
    [599, 160, 267, 172], [397, 186, 468, 155], [603, 162, 269, 172], [397, 191, 481, 157], [601, 159, 264, 177],
    [400, 188, 470, 161], [601, 161, 268, 177], [402, 179, 445, 165], [599, 159, 265, 179], [396, 177, 447, 166],
    [1002, 403, 402, 166], [468, 197, 421, 167], [2, 3, 1588, 170],
  ].map(([distance_m, time_s, avg_pace_s_per_km, avg_hr]) => ({ distance_m, time_s, avg_pace_s_per_km, avg_hr, max_hr: null }));

  it("joins a warm up and cool down split by auto laps, and ignores stray laps", () => {
    const fit = fitLaps(intervals.prescription, realLaps);
    expect(fit.work.map((l) => l.time_s)).toEqual([160, 162, 159, 161, 159]);
    expect(fit.wu).toMatchObject({ distance_m: 1847, time_s: 722 });
    expect(fit.rec.map((l) => l.distance_m)).toEqual([397, 397, 400, 402]);
    expect(fit.cd).toMatchObject({ distance_m: 1472, time_s: 603 });
  });

  it("shows the real run's warm up, jogs and cool down", () => {
    const rows = actualRows(intervals, activity({ source: "garmin", laps: realLaps, planned_session_id: intervals.id }));
    expect(rows[0]).toMatchObject({ label: "Warm up", actual: { main: "6:31/km", sub: "12:02" } });
    expect(rows[1]).toMatchObject({ label: "Rep 1", actual: { main: "4:27/km", sub: "2:40" } });
    expect(rows[2]).toMatchObject({ label: "Recovery", actual: { main: "7:48/km", sub: "3:06" } });
    expect(rows[10]).toMatchObject({ label: "Recovery", actual: { main: "7:27/km", sub: "2:57" } });
    expect(rows[11]).toMatchObject({ label: "Cool down", actual: { main: "6:50/km", sub: "10:03" } });
    const real = activity({ source: "garmin", laps: realLaps, planned_session_id: intervals.id });
    expect(recoveriesRow(intervals, real)).toMatchObject({ label: "Recoveries", plan: "5 × 400m jog", actual: { main: "7:42/km", sub: "3:04" } });
  });

  // Louise's real week 1 threshold (23 Dec 2026): Auto Lap cut each 8min block in two at 1km. Times, paces and heart
  // rates are as intervals.icu shows them; distances are worked out from time and pace.
  const realThreshold: Lap[] = [
    [1005, 431, 429, 121], [661, 289, 437, 127],
    [1000, 301, 301, 158], [611, 179, 293, 171], [238, 121, 509, 154],
    [993, 289, 291, 168], [642, 190, 296, 177], [293, 121, 413, 167],
    [995, 390, 392, 159], [508, 209, 411, 162], [24, 10, 411, 165],
  ].map(([distance_m, time_s, avg_pace_s_per_km, avg_hr]) => ({ distance_m, time_s, avg_pace_s_per_km, avg_hr, max_hr: null }));

  it("joins threshold blocks that Auto Lap cut at 1km", () => {
    const fit = fitLaps(threshold.prescription, realThreshold);
    expect(fit.work.map((l) => l.time_s)).toEqual([480, 479]);
    expect(fit.work.map((l) => l.avg_pace_s_per_km)).toEqual([298, 293]);
    expect(fit.wu?.time_s).toBe(720);
    expect(fit.rec.map((l) => l.time_s)).toEqual([121]);
    expect(fit.cd?.time_s).toBe(609);
    const real = activity({ source: "garmin", laps: realThreshold });
    const rows = actualRows(threshold, real);
    expect(rows.every((r) => r.actual !== null)).toBe(true);
    // Both jogs show, the one after the last block too, so there's an average and a switch.
    expect(rows.map((r) => r.label)).toEqual(["Warm up", "Block 1", "Recovery", "Block 2", "Recovery", "Cool down"]);
    expect(rows[4].actual).toEqual({ main: "6:53/km", sub: "2:01" });
    expect(recoveriesRow(threshold, real)).toMatchObject({ plan: "2 × 2min jog", actual: { sub: "2:01" } });
    expect(needsSplitsTip(threshold, real)).toBe(false);
  });

  it("finds every longer rep in the plan with Auto Lap on", () => {
    // What the watch records for a step: 1km laps, then what's left.
    const cut = (metres: number, sPerKm: number): Lap[] => {
      const out: Lap[] = [];
      for (let left = metres; left > 0; left -= 1000) out.push(lap(Math.min(left, 1000), Math.round((Math.min(left, 1000) * sPerKm) / 1000)));
      return out;
    };
    const long = seedSessions().filter((s) => ["interval", "threshold", "tempo", "goal_pace", "time_trial"].includes(s.prescription.type));
    for (const s of long) {
      const p = s.prescription;
      const n = p.reps ?? p.blocks ?? 1;
      const sPerKm = p.band_s_per_km?.[1] ?? p.goal_s_per_km ?? 280;
      const metres = p.rep_m ?? (p.block_km ?? p.distance_km ?? 0) * 1000;
      const rep = Math.round(metres || (p.block_min! * 60_000) / sPerKm);
      const laps = [...cut(1850, 390), ...Array.from({ length: n }, () => [...cut(rep, sPerKm), ...cut(350, 450)]).flat(), ...cut(1540, 390)];
      const work = fitLaps(p, laps).work;
      expect(work.map((l) => Math.abs(l.distance_m - rep) < 5), s.id).toEqual(Array(n).fill(true));
    }
  });

  it("doesn't take a plain run for a workout because it has the same number of laps", () => {
    expect(fitLaps(threshold.prescription, Array.from({ length: 5 }, () => lap(1000, 370))).work).toEqual([]);
  });

  it("still finds the reps on a hard day, well outside the target", () => {
    const laps = [lap(1000, 410), lap(750, 310), lap(1000, 350), lap(371, 130), lap(260, 120), lap(1000, 352), lap(360, 128), lap(260, 120), lap(1000, 400), lap(480, 200)];
    expect(fitLaps(threshold.prescription, laps).work.map((l) => l.time_s)).toEqual([480, 480]);
  });

  it("finds nothing in a run with no laps", () => {
    expect(fitLaps(threshold.prescription, null).work).toEqual([]);
    expect(fitLaps(threshold.prescription, [lap(7100, 2300)]).work).toEqual([]);
  });
});

describe("what the screens show", () => {
  it("rep check on Is this your run?", () => {
    expect(repCheck(threshold, thresholdLaps)).toEqual({ label: "Threshold blocks · aim 4:58–5:05", paces: [302, 304] });
    expect(repCheck(easy, thresholdLaps)).toBeNull();
  });

  it("the banner says both blocks are split", () => {
    expect(splitNote(threshold, thresholdLaps)).toBe(", with both blocks split");
    expect(splitNote(threshold, null)).toBe("");
  });

  it("plan against actual, with laps", () => {
    const rows = actualRows(threshold, activity({ source: "garmin", laps: thresholdLaps }));
    expect(rows.map((r) => r.label)).toEqual(["Warm up", "Block 1", "Recovery", "Block 2", "Cool down"]);
    expect(rows[0].plan).toBe("Plan 12:00 · easy");
    expect(rows[1]).toMatchObject({ plan: "Plan 8:00 · 4:58–5:05", actual: { main: "5:02/km", sub: "8:00" } });
  });

  it("plan with dashes when entered by hand, and the splits tip", () => {
    const manual = activity({});
    expect(actualRows(threshold, manual).every((r) => r.actual === null)).toBe(true);
    expect(needsSplitsTip(threshold, manual)).toBe(true);
    expect(needsSplitsTip(threshold, activity({ source: "garmin", laps: thresholdLaps }))).toBe(false);
  });

  it("intervals: one row per rep, with a jog after each", () => {
    const rows = actualRows(intervals, null);
    expect(rows.map((r) => r.label)).toEqual(["Warm up", "Rep 1", "Recovery", "Rep 2", "Recovery", "Rep 3", "Recovery", "Rep 4", "Recovery", "Rep 5", "Recovery", "Cool down"]);
    expect(rows[1].plan).toBe("Plan 4:25–4:35/km");
    expect(rows[2]).toMatchObject({ plan: "400m jog", recovery: true });
  });

  it("only averages the recoveries when there are two or more", () => {
    expect(recoveriesRow(intervals, null)).toMatchObject({ plan: "5 × 400m jog", actual: null });
    // One recovery, or none: nothing to average.
    expect(recoveriesRow(threshold, activity({ source: "garmin", laps: thresholdLaps }))).toBeNull();
    expect(recoveriesRow(easy, null)).toBeNull();
  });

  // Louise's real week 1 easy + strides (24 Dec 2026): Auto Lap's km splits, then 4 strides with a walk or jog after
  // each. Times, paces and heart rates are as intervals.icu shows them; distances are worked out from time and pace.
  const realStrides: Lap[] = [
    [1005, 363, 361, 132], [1003, 363, 362, 147], [997, 364, 365, 147], [1000, 369, 369, 155], [907, 342, 377, 158],
    [82, 20, 245, 161], [162, 59, 365, 165], [81, 20, 247, 165], [152, 60, 396, 167],
    [79, 20, 252, 167], [146, 60, 412, 168], [81, 20, 246, 172], [139, 67, 482, 173],
  ].map(([distance_m, time_s, avg_pace_s_per_km, avg_hr]) => ({ distance_m, time_s, avg_pace_s_per_km, avg_hr, max_hr: null }));
  const realEasy = activity({ source: "garmin", laps: realStrides, planned_session_id: easy.id, time_s: 2124, avg_pace_s_per_km: 364 });

  it("easy + strides: km by km, then each stride with its recovery", () => {
    const rows = actualRows(easy, realEasy);
    expect(rows.filter((r) => !r.recovery).map((r) => r.label)).toEqual(["Km 1", "Km 2", "Km 3", "Km 4", "Last 0.91km", "Stride 1", "Stride 2", "Stride 3", "Stride 4"]);
    expect(rows[0]).toMatchObject({ plan: "Plan 6:00–6:30/km", actual: { main: "6:01/km", sub: "6:03" } });
    expect(rows[5]).toMatchObject({ plan: "Plan 20secs", work: true, actual: { main: "4:05/km", sub: "0:20" } });
    expect(rows[6]).toMatchObject({ label: "Recovery", recovery: true, actual: { main: "6:05/km", sub: "0:59" } });
    expect(rows).toHaveLength(13);
    expect(recoveriesRow(easy, realEasy)).toMatchObject({ plan: "4 × 1min walk or jog", actual: { sub: "1:02" } });
    expect(hardLaps(easy.prescription, realStrides)).toHaveLength(4);
  });

  it("strides: a short quick lap early on isn't one, and a jog home comes after them", () => {
    const fit = fitEasy(easy.prescription, [lap(1000, 365), lap(70, 20), ...realStrides, lap(1000, 380)]);
    expect(fit.strides).toHaveLength(4);
    expect(fit.easy).toHaveLength(7);
    expect(fit.rec).toHaveLength(4);
    expect(fit.after?.time_s).toBe(380);
  });

  it("strides the watch didn't split show as one row with a dash", () => {
    const rows = actualRows(easy, { ...realEasy, laps: realStrides.slice(0, 5) });
    expect(rows[rows.length - 1]).toMatchObject({ label: "Strides", actual: null });
  });

  it("long runs go km by km too", () => {
    const long: PlannedSession = { ...threshold, id: "w01-long", slot: "long", prescription: { type: "long", minutes: 50, band_s_per_km: [365, 395] } };
    const laps = [lap(1000, 380), lap(1000, 382), lap(500, 190)];
    const rows = actualRows(long, activity({ source: "garmin", laps, planned_session_id: long.id }));
    expect(rows.map((r) => r.label)).toEqual(["Km 1", "Km 2", "Last 0.50km"]);
    expect(rows[0].plan).toBe("Plan 6:05–6:35/km");
  });

  it("easy runs with no laps use the whole run", () => {
    const rows = actualRows(easy, activity({ planned_session_id: easy.id, time_s: 1900, avg_pace_s_per_km: 372 }));
    expect(rows[0].actual).toEqual({ main: "6:12/km", sub: "31:40" });
  });
});

describe("typing a run in", () => {
  it.each([
    ["7.1", 7.1],
    ["7,1", 7.1],
    [" 10 ", 10],
    ["0.2", null],
    ["abc", null],
  ])("distance %s", (input, out) => expect(parseKm(input)).toBe(out));

  it.each([
    ["5:24", 324],
    ["5.24", 324],
    ["524", 324],
    ["10:05", 605],
    ["5:75", null],
    ["2:00", null],
    ["5", null],
  ])("pace %s", (input, out) => expect(parsePace(input)).toBe(out));
});

describe("reading intervals.icu", () => {
  it("turns heart rate streams into a short trace", () => {
    const hr = Array.from({ length: 600 }, (_, i) => 140 + (i % 10));
    const trace = toHrTrace([
      { type: "time", data: hr.map((_, i) => i) },
      { type: "heartrate", data: hr },
    ])!;
    expect(trace.hr.length).toBeLessThanOrEqual(240);
    expect(trace.t[0]).toBe(0);
    expect(Math.min(...trace.hr)).toBeGreaterThanOrEqual(140);
    expect(toHrTrace([{ type: "fixed_heartrate", data: hr }])?.hr.length).toBeGreaterThan(0);
    expect(toHrTrace([{ type: "watts", data: hr }])).toBeNull();
    expect(toHrTrace({ error: "nope" })).toBeNull();
  });

  it("turns an activity into a run", () => {
    expect(
      toRun({ id: "i123", type: "Run", start_date_local: "2026-12-23T18:42:11", distance: 7100, moving_time: 2300, average_heartrate: 151.4, max_heartrate: 172 }),
    ).toEqual({
      external_id: "i123",
      date: "2026-12-23",
      start_time: "6:42 pm",
      distance_km: 7.1,
      time_s: 2300,
      avg_pace_s_per_km: 324,
      avg_hr: 151,
      max_hr: 172,
    });
  });

  it("skips activities with no distance", () => {
    expect(toRun({ id: 1, type: "Run", start_date_local: "2026-12-23T07:00:00", distance: 0, moving_time: 600 })).toBeNull();
  });

  it("turns an interval into a lap", () => {
    expect(toLap({ distance: 600, moving_time: 161, average_heartrate: 170.6 })).toEqual({
      distance_m: 600,
      time_s: 161,
      avg_pace_s_per_km: 268,
      avg_hr: 171,
      max_hr: null,
    });
  });
});
