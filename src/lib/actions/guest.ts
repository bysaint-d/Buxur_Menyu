"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { mapError } from "@/lib/errors";
import { isLang, translate } from "@/lib/i18n";
import { currentLang, sessionUser } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

async function db() {
  const lang = await currentLang();
  const supabase = await createClient();
  if (!supabase) return { lang, supabase: null, error: translate(lang, "db_needed") };
  return { lang, supabase, error: null };
}

export async function setLanguage(formData: FormData) {
  const value = String(formData.get("lang") ?? "");
  if (!isLang(value)) return;
  const jar = await cookies();
  jar.set("buxur_lang", value, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function placeOrder(input: {
  customerName: string;
  phone: string;
  orderType: string;
  tableNumber: string;
  notes: string;
  idempotencyKey: string;
  items: { productId: string; variantId: string | null; quantity: number }[];
}) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  if (input.items.length === 0 || input.items.some((item) => !/^\d+$/.test(item.productId))) {
    return { ok: false as const, error: translate(lang, "db_needed") };
  }
  const { data, error: rpcError } = await supabase.rpc("v3_buxur_place_order", {
    p: {
      customer_name: input.customerName,
      phone: input.phone,
      order_type: input.orderType,
      table_number: input.tableNumber,
      notes: input.notes,
      idempotency_key: input.idempotencyKey,
      items: input.items.map((item) => ({
        product_id: Number(item.productId),
        variant_id: item.variantId && /^\d+$/.test(item.variantId) ? Number(item.variantId) : null,
        quantity: item.quantity,
      })),
    },
  });
  if (rpcError) return { ok: false as const, error: mapError(rpcError.message, lang) };
  return { ok: true as const, data };
}

export async function listSlots(date: string) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed"), slots: [] };
  const { data, error: rpcError } = await supabase.rpc("v3_buxur_list_slots", { p_date: date });
  if (rpcError) return { ok: false as const, error: mapError(rpcError.message, lang), slots: [] };
  return { ok: true as const, error: null, slots: (data ?? []) as { time: string; remaining: number }[] };
}

export async function createReservation(input: {
  date: string;
  time: string;
  guests: number;
  customerName: string;
  phone: string;
  note: string;
  idempotencyKey: string;
}) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const { data, error: rpcError } = await supabase.rpc("v3_buxur_create_reservation", {
    p: {
      date: input.date,
      time: input.time,
      guests: input.guests,
      customer_name: input.customerName,
      phone: input.phone,
      note: input.note,
      idempotency_key: input.idempotencyKey,
    },
  });
  if (rpcError) return { ok: false as const, error: mapError(rpcError.message, lang) };
  return { ok: true as const, data };
}

export async function cancelReservation(input: { code: string; phone: string }) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const { data, error: rpcError } = await supabase.rpc("v3_buxur_cancel_reservation", {
    p_code: input.code,
    p_phone: input.phone,
  });
  if (rpcError) return { ok: false as const, error: mapError(rpcError.message, lang) };
  return { ok: true as const, data };
}

function siteOrigin() {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://buxur-dev.pages.dev";
}

function afterLogin(next: string | undefined) {
  if (next === "admin") return "/admin_buxur";
  if (next === "/hesab" || next === "/loyalliq") return next;
  return "/hesab";
}

export async function signUpCustomer(input: {
  name: string;
  phone: string;
  email: string;
  password: string;
  confirm: string;
  accepted: boolean;
}) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false as const, error: translate(lang, "auth_generic") };
  if (input.password.length < 8 || input.password.length > 72) return { ok: false as const, error: translate(lang, "auth_generic") };
  if (input.password !== input.confirm) return { ok: false as const, error: translate(lang, "password_mismatch") };
  if (!input.accepted) return { ok: false as const, error: translate(lang, "terms_required") };
  const { data, error: authError } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      emailRedirectTo: `${siteOrigin()}/auth/callback?next=/hesab`,
      data: { name: input.name.trim(), phone: input.phone.trim() },
    },
  });
  if (authError) {
    if (/already|registered|exists/i.test(authError.message)) return { ok: true as const, message: translate(lang, "signup_quiet") };
    return { ok: false as const, error: authError.message };
  }
  if (!data.session) return { ok: true as const, message: translate(lang, "email_pending") };
  const { error: cardError } = await supabase.rpc("v3_buxur_ensure_customer", {
    p_name: input.name,
    p_phone: input.phone,
  });
  if (cardError) return { ok: false as const, error: mapError(cardError.message, lang) };
  redirect("/hesab");
}

export async function signIn(input: { email: string; password: string; next?: string }) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });
  if (authError) {
    if (/not confirmed/i.test(authError.message)) return { ok: false as const, error: translate(lang, "email_pending") };
    return { ok: false as const, error: translate(lang, "auth_generic") };
  }
  redirect(afterLogin(input.next));
}

export async function signInWithGoogle() {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const { data, error: authError } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteOrigin()}/auth/callback?next=/hesab` },
  });
  if (authError || !data.url) return { ok: false as const, error: authError?.message ?? "Google girişini başlatmaq mümkün olmadı." };
  redirect(data.url);
}

export async function ensureCustomerProfile(input: { name: string; phone: string }) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  if (input.name.trim().length < 2 || input.phone.replace(/\D/g, "").length < 7) return { ok: false as const, error: "Ad və düzgün telefon nömrəsi daxil edin." };
  const { error: rpcError } = await supabase.rpc("v3_buxur_ensure_customer", { p_name: input.name.trim(), p_phone: input.phone.trim() });
  if (rpcError) return { ok: false as const, error: mapError(rpcError.message, lang) };
  revalidatePath("/hesab");
  revalidatePath("/loyalliq");
  redirect("/loyalliq");
}

export async function requestPasswordReset(email: string) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${siteOrigin()}/auth/callback?next=/hesab/sifre`,
  });
  if (resetError && !/not found|user/i.test(resetError.message)) return { ok: false as const, error: resetError.message };
  return { ok: true as const, message: translate(lang, "reset_sent") };
}

export async function updatePassword(input: { password: string; confirm: string }) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const, error: translate(lang, "email_pending") };
  if (input.password.length < 8 || input.password !== input.confirm) {
    return { ok: false as const, error: translate(lang, "password_mismatch") };
  }
  const { error: updateError } = await supabase.auth.updateUser({ password: input.password });
  if (updateError) return { ok: false as const, error: updateError.message };
  redirect("/hesab");
}

export async function signOut() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}

export async function updateProfile(input: { name: string; phone: string }) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const user = await sessionUser();
  if (!user) return { ok: false as const, error: mapError("not signed in", lang) };
  const { error: updateError } = await supabase
    .from("v3_buxur_customers")
    .update({ name: input.name.trim(), phone: input.phone.trim() })
    .eq("user_id", user.id);
  if (updateError) return { ok: false as const, error: mapError(updateError.message, lang) };
  revalidatePath("/hesab");
  return { ok: true as const };
}

export async function requestRedemption(rewardId: number) {
  const { lang, supabase, error } = await db();
  if (!supabase) return { ok: false as const, error: error ?? translate(lang, "db_needed") };
  const { data, error: rpcError } = await supabase.rpc("v3_buxur_request_redemption", { p_reward_id: rewardId });
  if (rpcError) return { ok: false as const, error: mapError(rpcError.message, lang) };
  revalidatePath("/hesab");
  return { ok: true as const, data: data as { token: string; expires_at: string } };
}
