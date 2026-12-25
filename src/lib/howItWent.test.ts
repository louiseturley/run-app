import { describe, expect, it } from "vitest";
import { howItWent } from "./howItWent";
import { seedSessions } from "./plan";
import type { Activity, Lap, PlannedSession } from "./types";

const intervals: PlannedSession = {
  id: "w01-quality_a",
  week: 1,
  slot: "quality_a",
  date: "2026-12-21",
  planned_date: "2026-12-21",
  prescription: { type: "interval", reps: 5, rep_m: 600, band_s_per_km: [265, 275], recovery: "400 m easy jog" },
  source: "plan",
  status: "done",
};

// Louise's real week 1 intervals (21 Dec 2026).
const realLaps: Lap[] = [
  [1002, 388, 387, 135], [2, 1, 431, 147], [843, 333, 395, 145],
  [599, 160, 267, 172], [397, 186, 468, 155], [603, 162, 269, 172], [397, 191, 481, 157], [601, 159, 264, 177],
  [400, 188, 470, 161], [601, 161, 268, 177], [402, 179, 445, 165], [599, 159, 265, 179], [396, 177, 447, 166],
  [1002, 403, 402, 166], [468, 197, 421, 167], [2, 3, 1588, 170],
].map(([distance_m, time_s, avg_pace_s_per_km, avg_hr]) => ({ distance_m, time_s, avg_pace_s_per_km, avg_hr, max_hr: null }));

const garmin = (over: Partial<Activity>): Activity => ({
  id: "a1",
  date: "2026-12-21",
  distance_km: 8.3,
  time_s: 3045,
  avg_pace_s_per_km: 366,
  avg_hr: 161,
  max_hr: 188,
  laps: realLaps,
  source: "garmin",
  external_id: "i1",
  planned_session_id: intervals.id,
  ...over,
});

const plan = seedSessions();
const get = (id: string) => plan.find((s) => s.id === id)!;
const detail = (id: string, a: Partial<Activity>) => howItWent(get(id), garmin(a), null, plan)!;

const lap = (distance_m: number, time_s: number, avg_hr: number | null = null): Lap => ({ distance_m, time_s, avg_pace_s_per_km: Math.round((time_s / distance_m) * 1000), avg_hr, max_hr: null });

/** A watch workout: warm up, each rep with a jog between, cool down. */
function workout(paces: number[], hrs: (number | null)[], rep: { m: number } | { min: number }): Lap[] {
  const wu = hrs[0] === null ? null : 135;
  const reps = paces.map((p, i) => ({ ...("m" in rep ? lap(rep.m, (p * rep.m) / 1000, hrs[i]) : lap((rep.min * 60_000) / p, rep.min * 60, hrs[i])), avg_pace_s_per_km: p }));
  return [lap(1800, 720, wu), ...reps.flatMap((l, i) => (i < reps.length - 1 ? [l, lap(300, 130, wu)] : [l])), lap(1500, 600, wu)];
}
const six = { m: 600 };
const eight = { min: 8 };

// Louise's real week 1 threshold (23 Dec 2026), cut at 1km by Auto Lap.
const realThreshold: Lap[] = [
  [1005, 431, 429, 121], [661, 289, 437, 127],
  [1000, 301, 301, 158], [611, 179, 293, 171], [238, 121, 509, 154],
  [993, 289, 291, 168], [642, 190, 296, 177], [293, 121, 413, 167],
  [995, 390, 392, 159], [508, 209, 411, 162], [24, 10, 411, 165],
].map(([distance_m, time_s, avg_pace_s_per_km, avg_hr]) => ({ distance_m, time_s, avg_pace_s_per_km, avg_hr, max_hr: null }));

describe("How it went: Louise's real runs", () => {
  it("week 1 intervals: steady, with a normal rise in heart rate", () => {
    expect(detail("w01-quality_a", {})).toMatchObject({
      verdict: "on_target",
      headline: "Steady all the way",
      short: "reps on target",
      detail: "All 5 reps on target. You kept a steady pace, 4:24 to 4:29/km. Heart rate went from 172 to 179 across the reps, a normal rise for hard running. Aim for the same pace next week, when there are six reps.",
    });
  });

  it("week 1 threshold: finishing 5secs/km faster is a good sign, never a reason to slow down", () => {
    expect(detail("w01-quality_b", { laps: realThreshold })).toMatchObject({
      verdict: "on_target",
      headline: "Strong finish",
      detail: "Both blocks on target. You had enough left to finish faster: 4:58, then 4:53/km. Heart rate averaged 167 over the blocks, comfortably under the 185 limit. Aim for the same pace next week, when there are three blocks.",
    });
  });
});

describe("How it went: reps and blocks", () => {
  const A = "w01-quality_a";
  const B = "w01-quality_b";
  const NEXT_A = "Aim for the same pace next week, when there are six reps.";
  const NEXT_B = "Aim for the same pace next week, when there are three blocks.";
  it.each<[string, string, Lap[], string, string]>([
    ["no heart rate", A, workout([268, 270, 269, 271, 270], [null, null, null, null, null], six), "Steady all the way", `All 5 reps on target. You kept a steady pace, 4:28 to 4:31/km. ${NEXT_A}`],
    ["sped up", A, workout([274, 273, 271, 269, 266], [165, 166, 168, 171, 175], six), "Strong finish", `All 5 reps on target. You had enough left to finish faster, with a last rep of 4:26/km. ${NEXT_A}`],
    ["went out too fast and faded", A, workout([258, 260, 268, 272, 276], [170, 172, 175, 177, 178], six), "Faded late",
      "All 5 reps on target. You slowed towards the end: the last rep was 4:36/km, 17secs/km slower than the first two. Next time, start nearer 4:25 so there’s more left for the last rep."],
    ["faded from a sensible start", A, workout([268, 269, 270, 274, 281], [null, null, null, null, null], six), "Faded late",
      "4 of 5 reps on target. You slowed towards the end: the last rep was 4:41/km, 13secs/km slower than the first two. Next time, start a little easier so you can hold it to the end."],
    ["a small fade gets no advice", A, workout([268, 268, 270, 272, 274], [null, null, null, null, null], six), "Faded late",
      `All 5 reps on target. You slowed towards the end: the last rep was 4:34/km, 6secs/km slower than the first two. ${NEXT_A}`],
    ["one rep slipped", A, workout([270, 270, 280, 271, 270], [null, null, null, null, null], six), "One slow rep", `4 of 5 reps on target. Rep 3 slipped to 4:40/km, just outside 4:25–4:35. ${NEXT_A}`],
    ["missed most, at a steady pace", A, workout([286, 287, 288, 287, 288], [null, null, null, null, null], six), "Tough one today",
      "0 of 5 reps on target. You kept a steady pace, 4:46 to 4:48/km, slower than 4:25–4:35. Next time, settle in at 4:35, the slower end of the target, and build from there."],
    ["heart rate climbing at the same pace", A, workout([270, 270, 271, 271, 270], [160, 162, 170, 175, 179], six), "Steady all the way",
      `All 5 reps on target. You kept a steady pace, 4:30 to 4:31/km. Heart rate climbed from 161 to 179 across the reps without you going faster, so it was getting harder. ${NEXT_A}`],
    ["threshold slightly quicker than the band", B, workout([293, 293], [165, 172], eight), "Steady all the way",
      `Both blocks on target. You kept a steady pace, 4:53/km, quicker than 4:58–5:05. Heart rate averaged 169 over the blocks, comfortably under the 185 limit. ${NEXT_B}`],
    ["threshold well over target with strain", B, workout([286, 286], [185, 189], eight), "Harder than planned",
      "Both blocks on target. You kept a steady pace, 4:46/km, quicker than 4:58–5:05. Heart rate averaged 187 over the blocks, above the 185 limit for threshold. Next time, ease back a little so it stays comfortably hard."],
    ["threshold well over target without strain", B, workout([286, 286], [168, 172], eight), "Steady all the way",
      `Both blocks on target. You kept a steady pace, 4:46/km, quicker than 4:58–5:05. Heart rate averaged 170 over the blocks, comfortably under the 185 limit. ${NEXT_B}`],
    ["threshold slowing in the second block", B, workout([300, 306], [170, 176], eight), "Faded late",
      `Both blocks on target. You slowed in the second block: 5:00, then 5:06/km. Heart rate averaged 173 over the blocks, comfortably under the 185 limit. ${NEXT_B}`],
  ])("%s", (_, id, laps, headline, text) => {
    expect(detail(id, { laps })).toMatchObject({ headline, detail: text });
  });

  it("leaves heart rate out when the sensor looks wrong", () => {
    for (const hrs of [[165, 199], [120, 130], [90, 95], [170, null]]) {
      expect(detail(B, { laps: workout([301, 302], hrs, eight) }).detail).not.toContain("Heart rate");
    }
  });

  it("some reps missing, and only one found", () => {
    const laps = [lap(1800, 720), lap(600, 162), lap(400, 190), lap(600, 162), lap(400, 190), lap(600, 162), lap(1500, 600)];
    expect(detail(A, { laps })).toMatchObject({ headline: "Some reps missing", detail: `Three of 5 reps run, 3 on target. You kept a steady pace, 4:30/km. The other 2 reps didn’t show up on your watch. ${NEXT_A}` });
    expect(detail(A, { laps: [lap(1800, 720), lap(600, 162), lap(1500, 600)] }).detail).toBe(`One of 5 reps run, 1 on target. It was 4:30/km, against 4:25–4:35. The other 4 reps didn’t show up on your watch. ${NEXT_A}`);
  });

  it("no laps", () => {
    expect(detail(A, { laps: null })).toMatchObject({ verdict: null, detail: "Your watch didn’t split the reps, so they can’t be checked." });
  });
});

describe("How it went: what's next", () => {
  const next = (id: string, laps: Lap[], sessions = plan) => howItWent(get(id), garmin({ laps }), null, sessions)!.detail.split(". ").pop();
  it.each<[string, string, Lap[], string]>([
    ["a different block length", "w02-quality_b", workout([301, 301, 301], [null, null, null], eight), "Next week’s threshold is 2×12min, at the same pace."],
    ["not next week", "w03-quality_b", workout([301, 301], [null, null], { min: 12 }), "Your next threshold is 3×10min on Wed 20 Jan, at the same pace."],
    ["a different pace", "w04-quality_a", workout([270, 270, 270, 270], [null, null, null, null], { m: 800 }), "Next week’s intervals are 5×1000m, at 4:28–4:38/km."],
    ["a different goal pace", "w09-quality_b", workout([280, 280, 280], [null, null, null], { m: 1600 }), "Next week’s goal pace is 2×2.4km, at 4:38/km."],
  ])("%s", (_, id, laps, text) => expect(next(id, laps)).toBe(text));

  it("is left out when there's none like it left", () => {
    expect(next("w15-quality_a", workout([270, 270, 270, 270, 270], [null, null, null, null, null], six))).toBe("You kept a steady pace, 4:30/km.");
    expect(next("w01-quality_a", realLaps, [])).toBe("Heart rate went from 172 to 179 across the reps, a normal rise for hard running.");
  });
});

describe("How it went: other runs", () => {
  const easy = (a: Partial<Activity>) => detail("w01-easy", { laps: null, time_s: 1830, avg_pace_s_per_km: 362, avg_hr: 148, ...a });
  it("easy runs", () => {
    expect(easy({})).toMatchObject({ verdict: "on_target", headline: "Nice and easy", short: "on target", detail: "6:02/km at an average 148bpm, easy as planned. Next week’s easy run is 35min." });
    expect(easy({ avg_hr: null }).detail).toBe("6:02/km, easy as planned. Next week’s easy run is 35min.");
    expect(easy({ avg_pace_s_per_km: 340 }).detail).toBe("5:40/km is a little quicker than easy pace. Next week’s easy run is 35min.");
    expect(easy({ avg_pace_s_per_km: 325 }).detail).toBe("5:25/km is quicker than easy pace. Next time, slow to 5:45/km or easier, so you’re fresh for the hard days.");
    expect(easy({ avg_hr: 164 }).detail).toBe("Heart rate averaged 164, above 155 for an easy run. Next time, ease off so it stays nearer 155.");
  });

  it("titles for easy and long runs", () => {
    expect(easy({ avg_pace_s_per_km: 340, avg_hr: 158 }).headline).toBe("Quicker than easy");
    expect(easy({ avg_hr: 158 }).headline).toBe("Harder than easy");
    expect(easy({ time_s: 1300 }).headline).toBe("Shorter than planned");
    const long = (a: Partial<Activity>) => detail("w01-long", { time_s: 3000, avg_pace_s_per_km: 380, avg_hr: 146, laps: [lap(3950, 1500, 144), lap(3950, 1500, 149)], ...a }).headline;
    expect(long({})).toBe("Strong and steady");
    expect(long({ laps: [lap(3950, 1500, 138), lap(3950, 1500, 153)] })).toBe("Heart rate crept up");
  });

  it("titles for tempo", () => {
    const tempo = (secs: number[], m = 1000) => detail("w04-quality_b", { laps: [lap(1800, 720), ...secs.map((t) => lap(m, t)), lap(1500, 600)] }).headline;
    expect(tempo([300, 303, 312])).toBe("Faded late");
    expect(tempo([310, 304, 298])).toBe("Strong finish");
    expect(tempo([325, 325, 325])).toBe("Tough one today");
  });

  it("titles for uneven reps and more than one slow one", () => {
    const title = (paces: number[]) => detail("w01-quality_a", { laps: workout(paces, paces.map(() => null), six) }).headline;
    expect(title([270, 270, 260, 274, 270])).toBe("Up and down");
    expect(title([270, 270, 281, 282, 270])).toBe("Two slow reps");
  });

  it("long runs", () => {
    const long = (hrs: [number, number]) => detail("w01-long", { time_s: 3000, avg_pace_s_per_km: 380, avg_hr: 146, laps: [lap(3950, 1500, hrs[0]), lap(3950, 1500, hrs[1])] });
    expect(long([144, 149]).detail).toBe("6:20/km at an average 146bpm, easy as planned. Heart rate only rose 5bpm from the first half to the second. Next week’s long run is 60min.");
    expect(long([138, 153]).detail).toBe("Heart rate drifted up 15bpm from the first half to the second. Next time, start a little slower so it stays level.");
  });

  it("tempo, cut at 1km by Auto Lap", () => {
    const laps = [lap(1800, 720), lap(1000, 303), lap(1000, 303), lap(970, 294), lap(1500, 600)];
    expect(detail("w04-quality_b", { laps })).toMatchObject({ headline: "Steady all the way", detail: "5:03/km for 15:00, against 5:00–5:08. You kept a steady pace. Your next tempo is 25min on Wed 3 Feb, at the same pace." });
  });

  it("time trials and the race", () => {
    const laps = [lap(1800, 720), lap(1000, 270), lap(1000, 278), lap(1000, 284), lap(220, 62), lap(1500, 600)];
    expect(detail("w06-quality_b", { laps })).toMatchObject({ headline: "14:54 for 3.22km", detail: "Inside the 15:00 checkpoint. Your second half was 9secs/km slower, so start a little easier next time. Your next time trial is 5km on Wed 17 Mar." });
    const race = plan.find((s) => s.slot === "race")!;
    expect(howItWent(race, garmin({ laps: null, time_s: 1378 }), null, plan)).toMatchObject({ verdict: null, detail: "Race day isn’t scored. Well run." });
  });

  it("isn't shown for a run typed in by hand", () => {
    expect(howItWent(intervals, garmin({ source: "manual", laps: null }))).toBeNull();
  });
});
