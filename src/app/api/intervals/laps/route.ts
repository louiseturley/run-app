// GET /api/intervals/laps?id=i123456: the laps of one run.
import { refuseUnlessLouise } from "@/lib/server/auth";
import { lapsOf } from "@/lib/server/intervals";
import { failure } from "../errors";

export async function GET(req: Request) {
  const refused = await refuseUnlessLouise(req);
  if (refused) return refused;
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^[\w-]{1,40}$/.test(id)) return Response.json({ error: "bad_id" }, { status: 400 });
  try {
    return Response.json({ laps: await lapsOf(id) });
  } catch (e) {
    return failure(e);
  }
}
