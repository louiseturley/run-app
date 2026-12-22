import { describe, expect, it } from "vitest";
import { seedSessions } from "./plan";
import { estimateKm, minutes, steps } from "./session";

const get = (id: string) => seedSessions().find((s) => s.id === id)!;

describe("estimates, against Louise's real runs", () => {
  it("week 1 intervals: 50:45 and 8.3km", () => {
    expect(minutes(get("w01-quality_a"))).toBe(51);
    expect(estimateKm(get("w01-quality_a"))).toBeCloseTo(8.2, 1);
  });

  it("week 1 threshold: 42:07 and 6.97km", () => {
    expect(minutes(get("w01-quality_b"))).toBe(42);
    expect(Math.abs(estimateKm(get("w01-quality_b")) - 6.97)).toBeLessThan(0.1);
  });
});

it("gives warm ups and cool downs no pace target", () => {
  const all = steps(get("w02-quality_b"));
  expect(all[0]).toMatchObject({ label: "Warm up", sub: "Easy, any pace", right: "12:00" });
  expect(all[2]).toMatchObject({ label: "Cool down", sub: "Easy, any pace", right: "10:00" });
});
