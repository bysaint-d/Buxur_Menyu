import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicSupabase } from "@/lib/env";

export function createAdminClient() {
  const env = publicSupabase();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!env || !key) return null;
  return createClient(env.url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
