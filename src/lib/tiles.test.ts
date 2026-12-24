import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import plan from "../../data/plan.json";
import { gymTileOf, tileOf } from "./session";
import type { PlannedSession } from "./types";

const tile = (prescription: object) => tileOf({ prescription, adjusted: null } as unknown as PlannedSession);

describe("workout tiles", () => {
  it.each([["Pull", "gym-pull"], ["Push", "gym-push"], ["Legs", "gym-legs"], ["Pilates", "gym-pilates"], ["BodyPump", "gym"], ["Boxing", "gym"]])("%s uses %s", (name, want) => {
    expect(gymTileOf(name)).toBe(want);
  });

  it("tells the race week sharpener from intervals", () => {
    expect(tile({ type: "interval" })).toBe("intervals");
    expect(tile({ type: "interval", note: "sharpener" })).toBe("sharpener");
    expect(JSON.stringify(plan)).toContain('"note":"sharpener"');
  });

  it("every tile the app saves for offline is a file, and every file is saved", () => {
    const listed = /const TILES = (\[.*?\])/.exec(readFileSync("public/sw.js", "utf8"))![1];
    const names: string[] = JSON.parse(listed);
    for (const n of names) expect(existsSync(`public/tiles/${n}.svg`), n).toBe(true);
    expect(readdirSync("public/tiles").sort()).toEqual(names.map((n) => `${n}.svg`).sort());
  });
});
