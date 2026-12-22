// The export for Claude, on the real plan with one made-up run and one change.
import { describe, expect, it } from "vitest";
import { buildExport, describe as describeRx } from "./export";
import { seedGym, seedSessions } from "./plan";
import type { Activity } from "./types";

const sessions = seedSessions().map((s) => (s.id === "w01-quality_a" ? { ...s, status: "done" as const } : s));
const w4 = sessions.find((s) => s.week === 4 && s.slot === "quality_a")!;
const adjusted = sessions.map((s) => (s.id === w4.id ? { ...s, adjusted: { ...s.prescription, band_s_per_km: [262, 272] as [number, number] } } : s));
const run: Activity = {
  id: "a1",
  date: "2026-12-21",
  distance_km: 8.3,
  time_s: 3045,
  avg_pace_s_per_km: 366,
  avg_hr: 150,
  max_hr: 178,
  laps: null,
  source: "garmin",
  external_id: "i1",
  planned_session_id: "w01-quality_a",
};

describe("export for Claude", () => {
  const out = buildExport({
    sessions: adjusted,
    gyms: seedGym(),
    activities: [run],
    adjustments: [{ rule_id: "1.8", summary: "Intervals 3secs/km faster from week 4.", change: {}, created_at: "2027-01-03T08:00:00Z" }],
    today: "2026-12-22",
  });

  it("describes a session in plain words", () => {
    expect(describeRx(sessions[0].prescription)).toBe("5×600m at 4:25–4:35/km, 400m easy jog");
  });

  it("has every section, and the JSON parses", () => {
    for (const h of ["# Run plan export · Tue 22 Dec 2026", "## How it's going", "## Results so far", "## Changes the plan has made", "## The plan as it now stands", "### Week 16", "## Data (JSON)"]) {
      expect(out.markdown).toContain(h);
    }
    expect(JSON.parse(out.json).sessions.length).toBe(sessions.length);
    expect(out.filename).toBe("run-plan-2026-12-22.md");
  });

  it("lists the run, the change, the gym and a faster session", () => {
    expect(out.markdown).toContain("Intervals (5×600m at 4:25–4:35/km, 400m easy jog): 8.30km, 50:45, 6:06/km avg, HR 150 avg, 178 max · from Garmin");
    expect(out.markdown).toContain("rule 1.8: Intervals 3secs/km faster from week 4.");
    expect(out.markdown).toContain("Gym: Pull (Back, Biceps, Abs)");
    expect(out.markdown).toContain("at 4:22–4:32/km, 400m easy jog (plan made this faster; was 4×800m at 4:25–4:35/km, 400m easy jog)");
  });
});
