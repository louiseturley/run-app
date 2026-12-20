import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True once the Supabase keys are set. Until then the app keeps data in this browser only. */
export const supabaseConfigured = Boolean(url && anonKey);

export const ALLOWED_EMAIL = (process.env.NEXT_PUBLIC_ALLOWED_EMAIL ?? "").trim().toLowerCase();

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!supabaseConfigured) throw new Error("Supabase isn't set up yet");
  if (!client) {
    client = createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}
