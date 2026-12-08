import type { SupabaseClient } from "@supabase/supabase-js";
import { mapError } from "@/lib/errors";
import { currentLang } from "@/lib/data";
import { translate, type Lang } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

const rank = { staff: 1, manager: 2, owner: 3 } as const;
export type Role = keyof typeof rank;
type Denied = { ok: false; error: string };
type Allowed = { ok: true; supabase: SupabaseClient; userId: string; role: Role; name: string; lang: Lang };

export async function requireStaff(min: Role): Promise<Denied | Allowed> {
  const lang = await currentLang();
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: translate(lang, "db_needed") };
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return { ok: false, error: mapError("not signed in", lang) };
  const { data: staff, error: staffError } = await supabase
    .from("v3_buxur_staff")
    .select("role,is_active,name")
    .eq("user_id", data.claims.sub)
    .maybeSingle();
  if (staffError) return { ok: false, error: staffError.message };
  const role = staff?.role as Role | undefined;
  if (!staff?.is_active || !role || !(role in rank)) return { ok: false, error: mapError("not staff", lang) };
  if (rank[role] < rank[min]) return { ok: false, error: mapError("not manager", lang) };
  return { ok: true, supabase, userId: data.claims.sub, role, name: staff.name, lang };
}
