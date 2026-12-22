// POST /api/intervals/plan: puts the coming runs on the intervals.icu calendar, which sends them to Garmin.
// Reads the plan from the database, not from the phone, so an old copy of the app can't send an old plan.
import { databaseFor, refuseUnlessLouise } from "@/lib/server/auth";
import { sendPlan } from "@/lib/server/intervals";
import { todayNZ } from "@/lib/dates";
import type { PlannedSession } from "@/lib/types";
import { failure } from "../errors";

export async function POST(req: Request) {
  const refused = await refuseUnlessLouise(req);
  if (refused) return refused;
  const db = databaseFor(req);
  if (!db) return Response.json({ error: "not_signed_in" }, { status: 401 });
  const { data, error } = await db
    .from("planned_sessions")
    .select("id, week, slot, date:session_date, planned_date, prescription, adjusted, name, source, status");
  // An empty plan means something went wrong, so don't clear the calendar.
  if (error || !data?.length) return Response.json({ error: "no_plan" }, { status: 502 });
  try {
    return Response.json(await sendPlan(data as unknown as PlannedSession[], todayNZ()));
  } catch (e) {
    return failure(e);
  }
}
