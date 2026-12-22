import { describe, expect, it } from "vitest";
import { seedSessions } from "./plan";
import { rx } from "./session";
import type { PlannedSession } from "./types";
import { watchChanges, watchEvent, watchName, watchText, watchWindow, type CalendarEvent } from "./watch";

const all = seedSessions();
const get = (id: string) => all.find((s) => s.id === id)!;
const swap = (id: string, change: Partial<PlannedSession>) => all.map((s) => (s.id === id ? { ...s, ...change } : s));
let n = 0;
const onCalendar = (s: PlannedSession): CalendarEvent => ({ ...watchEvent(s), id: ++n });
const TODAY = "2026-12-22";
const week2 = all.filter((s) => s.week === 2);

describe("workout text", () => {
  it("writes intervals the way that reached Louise's watch", () => {
    expect(watchName(get("w02-quality_a"))).toBe("W2 R1 - Intervals 6x600m");
    expect(watchText(rx(get("w02-quality_a")))).toBe(
      [
        "- Warm up 12m intensity=warmup",
        "",
        "6x",
        "- Fast run 0.6km 4:35-4:25/km Pace intensity=interval",
        "- Easy jog 0.4km intensity=recovery",
        "",
        "- Cool down 10m intensity=cooldown",
      ].join("\n"),
    );
  });

  it("writes the rest of week 2", () => {
    expect(watchText(rx(get("w02-quality_b")))).toContain("3x\n- Threshold 8m 5:05-4:58/km Pace intensity=interval\n- Easy jog 2m intensity=recovery");
    expect(watchText(rx(get("w02-easy")))).toContain("- Easy run 35m 6:30-6:00/km Pace\n\n4x\n- Stride 20s ");
    expect(watchText(rx(get("w02-long")))).toBe("- Long run 60m 6:35-6:05/km Pace");
  });

  it("gives every step in all 16 weeks a length, and a pace unless it is a warm up, jog or cool down", () => {
    for (const s of all) {
      for (const line of watchText(rx(s)).split("\n")) {
        expect(line, `${s.id}: ${line}`).toMatch(/^$|^\d+x$|^- [A-Z][a-z ]+ [\d.]+(km|m|s) (\d+:\d\d-\d+:\d\d\/km Pace( intensity=interval)?|intensity=(warmup|recovery|cooldown))$/);
      }
      expect(watchName(s)).not.toContain("undefined");
    }
  });

  it("uses the adjusted paces when the rules have changed them", () => {
    const s = get("w02-quality_a");
    const faster = { ...s, adjusted: { ...s.prescription, band_s_per_km: [262, 272] as [number, number] } };
    expect(watchText(rx(faster))).toContain("4:32-4:22/km");
    expect(watchEvent(faster).external_id).not.toBe(watchEvent(s).external_id);
  });
});

describe("matching the calendar to the plan", () => {
  it("covers next week, but never the week 1 runs built by hand", () => {
    expect(watchWindow(TODAY)).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    expect(watchWindow("2026-12-30")).toEqual({ from: "2026-12-30", to: "2027-01-10" });
    expect(watchChanges(all, [], TODAY).add.map((e) => e.name)).toEqual(week2.map(watchName));
  });

  it("does nothing when the calendar already matches", () => {
    expect(watchChanges(all, week2.map(onCalendar), TODAY)).toEqual({ add: [], remove: [] });
  });

  it("replaces a moved run", () => {
    const calendar = week2.map(onCalendar);
    const r = watchChanges(swap("w02-quality_a", { date: "2026-12-29" }), calendar, TODAY);
    expect(r.add.map((e) => e.start_date_local)).toEqual(["2026-12-29T00:00:00"]);
    expect(r.remove).toEqual([calendar[0]]);
  });

  it("moves a missed run forward from a past day", () => {
    const old = onCalendar(get("w02-quality_a"));
    const r = watchChanges(swap("w02-quality_a", { date: "2026-12-31" }), [old], "2026-12-30");
    expect(r.add.map((e) => e.name)).toContain("W2 R1 - Intervals 6x600m");
    expect(r.remove).toEqual([old]);
  });

  it("removes a deleted run, and leaves finished runs and past days alone", () => {
    const calendar = week2.map(onCalendar);
    expect(watchChanges(all.filter((s) => s.id !== "w02-long"), calendar, TODAY).remove).toEqual([calendar[3]]);
    expect(watchChanges(swap("w02-quality_a", { status: "done" }), calendar, "2026-12-28").remove).toEqual([]);
    expect(watchChanges(all, calendar, "2026-12-31").remove).toEqual([]);
  });

  it("takes over the copy added by hand, and leaves anything else on the calendar", () => {
    const byHand: CalendarEvent = { id: 900, external_id: null, name: "W2 R1 - Intervals 6x600m", start_date_local: "2026-12-28T00:00:00" };
    const other: CalendarEvent = { id: 901, external_id: "someone-else", name: "Yoga", start_date_local: "2026-12-29T00:00:00" };
    const r = watchChanges(all, [byHand, other], TODAY);
    expect(r.add).toHaveLength(4);
    expect(r.remove).toEqual([byHand]);
  });
});
