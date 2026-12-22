import { describe, expect, it } from "vitest";
import { upNextDay } from "./dates";

describe("upNextDay", () => {
  it.each([
    ["2026-12-23", "Tomorrow:"],
    ["2026-12-24", "Thursday:"],
    ["2026-12-28", "Monday:"],
    ["2026-12-29", "Tue 29 Dec:"],
  ])("%s, seen on Tue 22 Dec, is %s", (d, words) => expect(upNextDay(d, "2026-12-22")).toBe(words));
  it("works across the new year", () => expect(upNextDay("2027-01-01", "2026-12-31")).toBe("Tomorrow:"));
});
