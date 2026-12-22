// Only Louise can use the intervals.icu routes. The app sends her Supabase sign-in token,
// and this checks it with Supabase before anything is fetched.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const allowed = (process.env.NEXT_PUBLIC_ALLOWED_EMAIL ?? "").trim().toLowerCase();

/** Returns a response to send back if the caller isn't allowed, or null if they are. */
export async function refuseUnlessLouise(req: Request): Promise<Response | null> {
  if (!url || !anonKey) {
    // No database yet: only allowed on a computer during development, never on the live site.
    return process.env.NODE_ENV === "production" ? Response.json({ error: "not_signed_in" }, { status: 401 }) : null;
  }
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "not_signed_in" }, { status: 401 });
  const db = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return Response.json({ error: "not_signed_in" }, { status: 401 });
  if (allowed && data.user.email?.toLowerCase() !== allowed) return Response.json({ error: "not_allowed" }, { status: 403 });
  return null;
}

/** The database as the caller sees it: her own rows only (row level security). Null when there's no database. */
export function databaseFor(req: Request) {
  const authorization = req.headers.get("authorization");
  if (!url || !anonKey || !authorization) return null;
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
}
