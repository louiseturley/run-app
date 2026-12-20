// GET /api/intervals/status: is intervals.icu set up, and does the key work?
import { refuseUnlessLouise } from "@/lib/server/auth";
import { athleteName, intervalsConfig } from "@/lib/server/intervals";
import { failure } from "../errors";

export async function GET(req: Request) {
  const refused = await refuseUnlessLouise(req);
  if (refused) return refused;
  if (!intervalsConfig()) return Response.json({ connected: false, error: "not_configured" });
  try {
    return Response.json({ connected: true, name: await athleteName() });
  } catch (e) {
    const res = failure(e);
    const body = (await res.json()) as { error: string };
    return Response.json({ connected: false, error: body.error });
  }
}
