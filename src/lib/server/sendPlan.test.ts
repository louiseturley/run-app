import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seedSessions } from "../plan";
import { watchEvent } from "../watch";
import { sendPlan } from "./intervals";

const sessions = seedSessions();
const TODAY = "2026-12-22";
let calendar: unknown[] = [];
let calls: { method: string; path: string; body: unknown }[] = [];
let failOn = "";

beforeEach(() => {
  calendar = [];
  calls = [];
  failOn = "";
  vi.stubEnv("INTERVALS_ATHLETE_ID", "i1");
  vi.stubEnv("INTERVALS_API_KEY", "test");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace("https://intervals.icu/api/v1", "");
    calls.push({ method: init.method ?? "GET", path, body: init.body ? JSON.parse(init.body as string) : null });
    if (failOn && path.includes(failOn)) return new Response("{}", { status: 500 });
    return Response.json(init.method === "GET" ? calendar : {});
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("sending the plan to intervals.icu", () => {
  it("adds week 2, looking back two weeks for missed runs", async () => {
    expect(await sendPlan(sessions, TODAY)).toEqual({ added: 4, removed: 0 });
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      "GET /athlete/i1/events?oldest=2026-12-08&newest=2027-01-03&category=WORKOUT",
      "POST /athlete/i1/events/bulk?upsert=true",
    ]);
  });

  it("only reads when nothing changed", async () => {
    calendar = sessions.filter((s) => s.week === 2).map((s, i) => ({ ...watchEvent(s), id: i }));
    await sendPlan(sessions, TODAY);
    expect(calls).toHaveLength(1);
  });

  it("adds the new copy before removing the old one, and keeps the old one if adding fails", async () => {
    calendar = sessions.filter((s) => s.week === 2).map((s, i) => ({ ...watchEvent(s), id: i }));
    const moved = sessions.map((s) => (s.id === "w02-long" ? { ...s, date: "2027-01-03" } : s));
    await sendPlan(moved, TODAY);
    expect(calls.map((c) => c.method)).toEqual(["GET", "POST", "PUT"]);
    expect(calls[2].body).toEqual([{ id: 3 }]);

    calls = [];
    failOn = "events/bulk?";
    await expect(sendPlan(moved, TODAY)).rejects.toThrow();
    expect(calls.map((c) => c.method)).toEqual(["GET", "POST"]);
  });
});
