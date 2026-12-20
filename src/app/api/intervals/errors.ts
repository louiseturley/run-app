// Turns an intervals.icu failure into a reply the app can show.
import { IntervalsError } from "@/lib/server/intervals";

export function failure(e: unknown): Response {
  if (e instanceof IntervalsError) {
    if (e.message === "not_configured") return Response.json({ error: "not_configured" }, { status: 503 });
    if (e.message === "bad_key") return Response.json({ error: "bad_key" }, { status: 502 });
    if (e.status === 404) return Response.json({ error: "not_found" }, { status: 502 });
  }
  return Response.json({ error: "unreachable" }, { status: 502 });
}

export const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
