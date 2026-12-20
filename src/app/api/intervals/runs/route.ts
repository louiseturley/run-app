// GET /api/intervals/runs?oldest=2026-12-21&newest=2026-12-27: runs in that range, without laps.
import { refuseUnlessLouise } from "@/lib/server/auth";
import { runsBetween } from "@/lib/server/intervals";
import { failure, isDate } from "../errors";

export async function GET(req: Request) {
  const refused = await refuseUnlessLouise(req);
  if (refused) return refused;
  const q = new URL(req.url).searchParams;
  const oldest = q.get("oldest");
  const newest = q.get("newest");
  if (!isDate(oldest) || !isDate(newest)) return Response.json({ error: "bad_dates" }, { status: 400 });
  try {
    return Response.json({ runs: await runsBetween(oldest, newest) });
  } catch (e) {
    return failure(e);
  }
}
