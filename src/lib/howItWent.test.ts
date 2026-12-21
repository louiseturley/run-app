import { describe, expect, it } from "vitest";
import { howItWent } from "./howItWent";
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

describe("How it went", () => {
  it("Louise's week 1 intervals: all on target, no fade", () => {
    expect(howItWent(intervals, garmin({}))).toMatchObject({
      verdict: "on_target",
      headline: "All 5 reps on target.",
      short: "reps on target",
      detail: "4:24 to 4:29/km, against 4:25–4:35. No fade: you finished as strong as you started.",
    });
  });

  it("names a rep that slipped, and a fade over 10 makes it a miss", () => {
    const laps = realLaps.map((l, i) => (i === 11 ? { ...l, avg_pace_s_per_km: 280, time_s: 168 } : l));
    expect(howItWent(intervals, garmin({ laps }))).toMatchObject({
      verdict: "miss",
      headline: "4 of 5 reps on target.",
      short: "4 of 5 reps on target",
      detail: "Rep 5 slipped to 4:40/km, just outside 4:25–4:35. The last rep faded by 12secs/km, a sign it was too hard.",
    });
  });

  it("an easy run at an easy effort", () => {
    const easy: PlannedSession = { ...intervals, id: "w01-easy", slot: "easy", prescription: { type: "easy", minutes: 30 } };
    expect(howItWent(easy, garmin({ laps: null, time_s: 1830, avg_pace_s_per_km: 362, avg_hr: 148 }))).toMatchObject({
      verdict: "on_target",
      headline: "On target.",
      short: "on target",
      detail: "6:02/km at an average 148bpm, easy as planned.",
    });
  });

  it("isn't shown for a run typed in by hand", () => {
    expect(howItWent(intervals, garmin({ source: "manual", laps: null }))).toBeNull();
  });
});
