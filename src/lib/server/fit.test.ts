import { describe, expect, it } from "vitest";
import { actualRows } from "../garmin";
import type { Activity, PlannedSession } from "../types";
import { lapsFromFit } from "./fit";

/** A tiny FIT file with one lap message per row: [ms, cm, average heart rate, highest]. */
function fitFile(rows: [number, number, number, number][], bigEndian = false): Uint8Array {
  const body: number[] = [];
  const u32 = (n: number) => {
    const b = [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff];
    return bigEndian ? b.reverse() : b;
  };
  // Definition for local message 0: a lap (19) with four fields, and one 2 byte extra field from a watch app.
  body.push(0x60, 0, bigEndian ? 1 : 0, ...(bigEndian ? [0, 19] : [19, 0]), 4, 8, 4, 0x86, 9, 4, 0x86, 15, 1, 2, 16, 1, 2, 1, 0, 2, 0);
  for (const [ms, cm, avg, max] of rows) body.push(0, ...u32(ms), ...u32(cm), avg, max, 7, 7);
  const n = body.length;
  return new Uint8Array([14, 32, 0, 0, n & 0xff, (n >> 8) & 0xff, 0, 0, 46, 70, 73, 84, 0, 0, ...body, 0, 0]);
}

// Louise's real easy + strides (24 Dec 2026), as the watch recorded it.
const REAL: [number, number, number, number][] = [
  [362_074, 100_000, 132, 144], [362_012, 100_000, 147, 154], [364_976, 100_000, 148, 156], [369_316, 100_000, 156, 162], [341_622, 90_643, 158, 161],
  [20_000, 7_729, 161, 164], [60_000, 16_434, 165, 167], [20_000, 8_004, 167, 171], [60_000, 14_998, 168, 172],
  [20_000, 8_234, 165, 169], [60_000, 14_450, 169, 172], [20_000, 8_480, 172, 177], [60_000, 12_539, 174, 181], [6_369, 1_805, 171, 172],
];

describe("lapsFromFit", () => {
  it("reads the watch's own laps", () => {
    const laps = lapsFromFit(fitFile(REAL));
    expect(laps).toHaveLength(14);
    expect(laps[5]).toEqual({ distance_m: 77.3, time_s: 20, avg_pace_s_per_km: 259, avg_hr: 161, max_hr: 164, from_watch: true });
    expect(lapsFromFit(fitFile(REAL, true))).toEqual(laps);
  });

  it("shows the same paces as Garmin Connect", () => {
    const easy: PlannedSession = {
      id: "w01-easy", week: 1, slot: "easy", date: "2026-12-24", planned_date: "2026-12-24",
      prescription: { type: "easy", minutes: 30, strides: 4 }, source: "plan", status: "done",
    };
    const activity: Activity = {
      id: "garmin-1", date: "2026-12-24", distance_km: 5.83, time_s: 2124, avg_pace_s_per_km: 364, avg_hr: 151, max_hr: 181,
      laps: lapsFromFit(fitFile(REAL)), source: "garmin", external_id: "1", planned_session_id: easy.id,
    };
    const rows = actualRows(easy, activity);
    const paces = (work: boolean) => rows.filter((r) => (work ? r.work : r.recovery)).map((r) => r.actual?.main);
    expect(paces(true)).toEqual(["4:19/km", "4:10/km", "4:03/km", "3:56/km"]);
    expect(paces(false)).toEqual(["6:05/km", "6:40/km", "6:55/km", "7:43/km"]);
  });

  it("gives nothing for no value, a cut off file or something else", () => {
    expect(lapsFromFit(fitFile([[20_000, 0xffffffff, 0xff, 0xff]]))).toEqual([{ distance_m: 0, time_s: 20, avg_pace_s_per_km: null, avg_hr: null, max_hr: null, from_watch: true }]);
    expect(lapsFromFit(fitFile(REAL).slice(0, 60))).toEqual([]);
    expect(lapsFromFit(new TextEncoder().encode("<html>not a fit file</html>"))).toEqual([]);
    expect(lapsFromFit(new Uint8Array())).toEqual([]);
  });
});
