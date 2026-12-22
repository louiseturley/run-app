import { describe, expect, it } from "vitest";
import { defaultRoom, formatClassTime, gymLine, isClassName, musclesOf, placeOf, withUsed } from "./gym";

describe("gym sessions", () => {
  it.each([
    ["Pull", ["Back", "Biceps", "Abs"]],
    ["Push", ["Shoulders", "Triceps", "Chest"]],
    ["Legs", ["Quads", "Hamstrings", "Glutes"]],
    ["Boxing", []],
  ])("%s starts with its defaults", (name, want) => {
    expect(musclesOf({ name, muscles: null })).toEqual(want);
  });

  it("keeps what she changed, even when she removed them all", () => {
    expect(musclesOf({ name: "Pull", muscles: ["Back"] })).toEqual(["Back"]);
    expect(musclesOf({ name: "Pull", muscles: [] })).toEqual([]);
  });

  it("sums a session up in one line", () => {
    const g = { id: "g", date: "2026-12-22", done: true, legs_heavy: false };
    expect(gymLine({ ...g, name: "Pull" })).toBe("Back · Biceps · Abs");
    expect(gymLine({ ...g, name: "Boxing" })).toBe("");
    expect(gymLine({ ...g, name: "BodyPump", is_class: true, class_time: "18:30", gym: "Howick", room: "Studio 1" })).toBe("6:30 pm · Howick · Studio 1");
  });

  it("knows the classes and their rooms", () => {
    expect(isClassName("BodyPump")).toBe(true);
    expect(isClassName("Pilates")).toBe(true);
    expect(isClassName("Pull")).toBe(false);
    expect(defaultRoom("BodyPump")).toBe("Studio 1");
    expect(defaultRoom("Pilates")).toBe("Mind Body Studio");
  });

  it.each([
    ["18:00", "6:00", "pm"],
    ["06:30", "6:30", "am"],
    ["12:15", "12:15", "pm"],
    ["00:05", "12:05", "am"],
  ])("shows %s as %s %s", (t, time, ampm) => {
    expect(formatClassTime(t)).toEqual({ time, ampm });
  });

  it("writes the place and keeps rooms she added", () => {
    expect(placeOf({ gym: "Howick", room: "Studio 1" })).toBe("Howick · Studio 1");
    expect(withUsed(["Studio 1", "Studio 2"], ["Spin room", null, "Studio 1"])).toEqual(["Studio 1", "Studio 2", "Spin room"]);
  });
});
