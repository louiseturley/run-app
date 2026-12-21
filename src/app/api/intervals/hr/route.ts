// GET /api/intervals/hr?id=i123456: one run's heart rate over time, for the graph on workout details.
import { refuseUnlessLouise } from "@/lib/server/auth";
import { hrTraceOf } from "@/lib/server/intervals";
import { failure } from "../errors";

export async function GET(req: Request) {
  const refused = await refuseUnlessLouise(req);
  if (refused) return refused;
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^[\w-]{1,40}$/.test(id)) return Response.json({ error: "bad_id" }, { status: 400 });
  try {
    return Response.json({ trace: await hrTraceOf(id) });
  } catch (e) {
    return failure(e);
  }
}
