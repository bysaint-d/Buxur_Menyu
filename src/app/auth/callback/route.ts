import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") === "/hesab/sifre" ? "/hesab/sifre" : "/hesab";
  const supabase = await createClient();
  if (!code || !supabase) {
    return NextResponse.redirect(new URL("/loyalliq", url.origin));
  }
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/loyalliq", url.origin));
  const { data } = await supabase.auth.getUser();
  const meta = data.user?.user_metadata ?? {};
  if (typeof meta.name === "string" && typeof meta.phone === "string") {
    await supabase.rpc("v3_buxur_ensure_customer", { p_name: meta.name, p_phone: meta.phone });
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
