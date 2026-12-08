"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/authz";
import { defaultColors, defaultHours, defaultOrderTypes, defaultSettings } from "@/lib/defaults";
import { mapError } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";

function fail(error: string) {
  return { ok: false as const, error };
}

async function gate(min: "staff" | "manager" | "owner") {
  const result = await requireStaff(min);
  if (!result.ok) return { error: result.error };
  return result;
}

function refresh() {
  revalidatePath("/", "layout");
  revalidatePath("/admin_buxur", "layout");
}

export async function lookupCard(code: string) {
  const auth = await gate("staff");
  if ("error" in auth) return fail(auth.error);
  const { data, error } = await auth.supabase.rpc("v3_buxur_lookup_card", { p_code: code });
  if (error) return fail(mapError(error.message, auth.lang));
  return { ok: true as const, data };
}

export async function awardStamps(input: {
  code: string;
  amount: number;
  purchaseRef: string;
  idempotencyKey: string;
  categoryId: number | null;
}) {
  const auth = await gate("staff");
  if ("error" in auth) return fail(auth.error);
  const { data, error } = await auth.supabase.rpc("v3_buxur_award_stamps", {
    p: {
      code: input.code,
      amount: input.amount,
      purchase_ref: input.purchaseRef,
      idempotency_key: input.idempotencyKey,
      category_id: input.categoryId,
    },
  });
  if (error) return fail(mapError(error.message, auth.lang));
  refresh();
  return { ok: true as const, data };
}

export async function redeemReward(input: { token: string; idempotencyKey: string }) {
  const auth = await gate("staff");
  if ("error" in auth) return fail(auth.error);
  const { data, error } = await auth.supabase.rpc("v3_buxur_redeem_reward", {
    p: { token: input.token, idempotency_key: input.idempotencyKey },
  });
  if (error) return fail(mapError(error.message, auth.lang));
  refresh();
  return { ok: true as const, data };
}

export async function reverseStamp(input: { id: number; reason: string; idempotencyKey: string }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { data, error } = await auth.supabase.rpc("v3_buxur_reverse_stamp", {
    p_id: input.id,
    p_reason: input.reason,
    p_key: input.idempotencyKey,
  });
  if (error) return fail(mapError(error.message, auth.lang));
  refresh();
  return { ok: true as const, data };
}

export async function adjustStamps(input: { code: string; amount: number; reason: string; idempotencyKey: string }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const code = input.code.trim().toLowerCase();
  const reason = input.reason.trim();
  if (!/^[a-f0-9]{32}$/.test(code)) return fail("Kart kodu düzgün deyil.");
  if (!Number.isInteger(input.amount) || input.amount === 0 || Math.abs(input.amount) > 20) return fail("Düzəliş -20 ilə 20 ştamp arasında olmalıdır.");
  if (reason.length < 3 || reason.length > 300) return fail("Səbəbi ən azı 3 simvolla qeyd edin.");
  const { data, error } = await auth.supabase.rpc("v3_buxur_adjust_stamps", {
    p: { code, amount: input.amount, reason, idempotency_key: input.idempotencyKey },
  });
  if (error) return fail(mapError(error.message, auth.lang));
  refresh();
  return { ok: true as const, data };
}

export async function setOrderStatus(input: { id: number; status: string; notes: string | null }) {
  const auth = await gate("staff");
  if ("error" in auth) return fail(auth.error);
  const { data, error } = await auth.supabase.rpc("v3_buxur_set_order_status", {
    p_id: input.id,
    p_status: input.status,
    p_notes: input.notes,
  });
  if (error) return fail(mapError(error.message, auth.lang));
  refresh();
  return { ok: true as const, data };
}

export async function setReservationStatus(input: { id: number; status: string; notes: string | null }) {
  const auth = await gate("staff");
  if ("error" in auth) return fail(auth.error);
  const { data, error } = await auth.supabase.rpc("v3_buxur_set_reservation_status", {
    p_id: input.id,
    p_status: input.status,
    p_notes: input.notes,
  });
  if (error) return fail(mapError(error.message, auth.lang));
  refresh();
  return { ok: true as const, data };
}

export async function saveCategory(input: { id: number; name_az: string; name_en: string; name_ru: string; is_published: boolean }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase
    .from("v3_buxur_categories")
    .update({
      name_az: input.name_az.trim(),
      name_en: input.name_en.trim() || null,
      name_ru: input.name_ru.trim() || null,
      is_published: input.is_published,
    })
    .eq("id", input.id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function addCategory(name: string) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const trimmed = name.trim();
  if (trimmed.length < 2) return fail(mapError("invalid name", auth.lang));
  const { count } = await auth.supabase.from("v3_buxur_categories").select("id", { count: "exact", head: true });
  const slug = `kateqoriya-${Date.now()}`;
  const { error } = await auth.supabase.from("v3_buxur_categories").insert({
    slug,
    name_az: trimmed,
    sort: count ?? 0,
    is_published: true,
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function deleteCategory(id: number) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { count } = await auth.supabase
    .from("v3_buxur_products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id);
  if ((count ?? 0) > 0) return fail("Kateqoriyada məhsul var. Əvvəl məhsulları silin.");
  const { error } = await auth.supabase.from("v3_buxur_categories").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function saveProduct(input: {
  id: number;
  name_az: string;
  name_en: string;
  name_ru: string;
  description_az: string;
  description_en: string;
  description_ru: string;
  price: number | null;
  is_available: boolean;
  variants: { id: number; name_az: string; name_en: string; name_ru: string; price: number; is_available: boolean }[];
}) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase
    .from("v3_buxur_products")
    .update({
      name_az: input.name_az.trim(),
      name_en: input.name_en.trim() || null,
      name_ru: input.name_ru.trim() || null,
      description_az: input.description_az,
      description_en: input.description_en.trim() || null,
      description_ru: input.description_ru.trim() || null,
      price: input.price,
      is_available: input.is_available,
    })
    .eq("id", input.id);
  if (error) return fail(error.message);
  for (const variant of input.variants) {
    const { error: variantError } = await auth.supabase
      .from("v3_buxur_product_variants")
      .update({
        name_az: variant.name_az.trim(),
        name_en: variant.name_en.trim() || null,
        name_ru: variant.name_ru.trim() || null,
        price: variant.price,
        is_available: variant.is_available,
      })
      .eq("id", variant.id)
      .eq("product_id", input.id);
    if (variantError) return fail(variantError.message);
  }
  refresh();
  return { ok: true as const };
}

export async function addProduct(input: { categoryId: number; name: string; price: number }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { count } = await auth.supabase
    .from("v3_buxur_products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", input.categoryId);
  const { error } = await auth.supabase.from("v3_buxur_products").insert({
    category_id: input.categoryId,
    slug: `mehsul-${Date.now()}`,
    name_az: input.name.trim(),
    description_az: "",
    price: input.price,
    image_status: "missing",
    is_available: true,
    sort: count ?? 0,
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function addVariant(input: { productId: number; name: string; price: number }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase.from("v3_buxur_product_variants").insert({
    product_id: input.productId,
    name_az: input.name.trim(),
    price: input.price,
    is_available: true,
    sort: 0,
  });
  if (error) return fail(error.message);
  await auth.supabase.from("v3_buxur_products").update({ price: null }).eq("id", input.productId);
  refresh();
  return { ok: true as const };
}

export async function deleteProduct(id: number) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase.from("v3_buxur_products").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function moveProduct(input: { id: number; direction: "up" | "down" }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { data: current } = await auth.supabase
    .from("v3_buxur_products")
    .select("id,category_id,sort")
    .eq("id", input.id)
    .maybeSingle();
  if (!current) return fail("Məhsul tapılmadı.");
  const { data: siblings } = await auth.supabase
    .from("v3_buxur_products")
    .select("id,sort")
    .eq("category_id", current.category_id);
  const list = [...(siblings ?? [])].sort((a, b) => a.sort - b.sort);
  const index = list.findIndex((item) => item.id === current.id);
  const neighbor = input.direction === "up" ? list[index - 1] : list[index + 1];
  if (!neighbor) return { ok: true as const };
  await auth.supabase.from("v3_buxur_products").update({ sort: neighbor.sort }).eq("id", current.id);
  await auth.supabase.from("v3_buxur_products").update({ sort: current.sort }).eq("id", neighbor.id);
  refresh();
  return { ok: true as const };
}

export async function placeProduct(input: { id: number; beforeId: number | null }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { data: current } = await auth.supabase.from("v3_buxur_products").select("id,category_id").eq("id", input.id).maybeSingle();
  if (!current) return fail("Məhsul tapılmadı.");
  const { data: siblings } = await auth.supabase.from("v3_buxur_products").select("id,sort").eq("category_id", current.category_id);
  const list = [...(siblings ?? [])].sort((a, b) => a.sort - b.sort).map((item) => item.id).filter((id) => id !== input.id);
  const index = input.beforeId == null ? list.length : Math.max(0, list.indexOf(input.beforeId));
  list.splice(index < 0 ? list.length : index, 0, input.id);
  for (const [sort, id] of list.entries()) {
    const { error } = await auth.supabase.from("v3_buxur_products").update({ sort }).eq("id", id);
    if (error) return fail(error.message);
  }
  refresh();
  return { ok: true as const };
}

export async function placeCategory(input: { id: number; beforeId: number | null }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { data } = await auth.supabase.from("v3_buxur_categories").select("id,sort").order("sort");
  const list = [...(data ?? [])].map((item) => item.id).filter((id) => id !== input.id);
  const index = input.beforeId == null ? list.length : Math.max(0, list.indexOf(input.beforeId));
  list.splice(index < 0 ? list.length : index, 0, input.id);
  for (const [sort, id] of list.entries()) {
    const { error } = await auth.supabase.from("v3_buxur_categories").update({ sort }).eq("id", id);
    if (error) return fail(error.message);
  }
  refresh();
  return { ok: true as const };
}

export async function setProductsAvailable(input: { ids: number[]; available: boolean }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  if (input.ids.length === 0) return fail("Məhsul seçilməyib.");
  const { error } = await auth.supabase.from("v3_buxur_products").update({ is_available: input.available }).in("id", input.ids);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function setImageFocus(input: { id: number; focus: string }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  if (!/^\d{1,3}% \d{1,3}%$/.test(input.focus)) return fail("Fokus nöqtəsi düzgün deyil.");
  const { error } = await auth.supabase.from("v3_buxur_products").update({ image_focus: input.focus }).eq("id", input.id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function setImageStatus(input: { id: number; status: "ready" | "pending" | "missing" }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const patch = input.status === "missing" ? { image_path: null, image_status: "missing" } : { image_status: input.status };
  const { data: row } = await auth.supabase.from("v3_buxur_products").select("image_path").eq("id", input.id).maybeSingle();
  if (input.status === "ready" && !row?.image_path) return fail("Təsdiq üçün əvvəl şəkil yükləyin.");
  if (input.status === "missing" && row?.image_path) {
    await auth.supabase.storage.from("v3-buxur-assets").remove([row.image_path]);
  }
  const { error } = await auth.supabase.from("v3_buxur_products").update(patch).eq("id", input.id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function uploadImage(formData: FormData) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const file = formData.get("file");
  const productId = Number(formData.get("productId"));
  const kind = String(formData.get("kind") ?? "product");
  if (!(file instanceof File) || file.size === 0) return fail("Fayl seçilməyib.");
  if (file.size > 5_000_000) return fail("Fayl 5 MB-dan böyükdür.");
  if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
    return fail("Yalnız JPEG, PNG, WEBP və ya AVIF.");
  }
  const ext = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
  const folder = kind === "gallery" ? "gallery" : kind === "logo" ? "brand" : kind === "cover" ? "brand" : "products";
  const path = `${folder}/${kind}-${productId || Date.now()}-${Date.now()}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: uploadError } = await auth.supabase.storage.from("v3-buxur-assets").upload(path, bytes, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) return fail(uploadError.message);
  if (kind === "product") {
    const { error } = await auth.supabase
      .from("v3_buxur_products")
      .update({ image_path: path, image_status: "pending" })
      .eq("id", productId);
    if (error) return fail(error.message);
  } else if (kind === "gallery") {
    const alt = String(formData.get("alt") ?? "");
    const { error } = await auth.supabase.from("v3_buxur_gallery").insert({ path, alt, sort: 0 });
    if (error) return fail(error.message);
  } else if (kind === "logo" || kind === "cover") {
    const column = kind === "logo" ? "logo_path" : "cover_path";
    const { error } = await auth.supabase.from("v3_buxur_restaurant_settings").update({ [column]: path }).eq("id", 1);
    if (error) return fail(error.message);
  }
  refresh();
  return { ok: true as const, path };
}

export async function removeGallery(id: number) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { data } = await auth.supabase.from("v3_buxur_gallery").select("path").eq("id", id).maybeSingle();
  if (data?.path) await auth.supabase.storage.from("v3-buxur-assets").remove([data.path]);
  const { error } = await auth.supabase.from("v3_buxur_gallery").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function saveSettings(input: Record<string, unknown>) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const colors = input.colors as typeof defaultColors;
  for (const value of Object.values(colors)) {
    if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value)) return fail("Rəng kodu #rrggbb olmalıdır.");
  }
  const { error } = await auth.supabase
    .from("v3_buxur_restaurant_settings")
    .update({
      name: String(input.name ?? "").trim(),
      description: String(input.description ?? ""),
      address: String(input.address ?? "").trim(),
      phone: String(input.phone ?? "").trim(),
      instagram: String(input.instagram ?? "").trim(),
      whatsapp: String(input.whatsapp ?? "").trim(),
      map_url: String(input.map_url ?? "").trim(),
      footer_text: String(input.footer_text ?? "").trim(),
      colors,
      typography: input.typography === "serif" ? "serif" : "inter",
      hours: input.hours,
      hours_confirmed: Boolean(input.hours_confirmed),
      homepage: input.homepage,
      order_types: input.order_types,
      orders_enabled: Boolean(input.orders_enabled),
      reservations_enabled: Boolean(input.reservations_enabled),
      default_language: input.default_language === "en" || input.default_language === "ru" ? input.default_language : "az",
    })
    .eq("id", 1);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function restoreDefaultSettings() {
  const auth = await gate("owner");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase
    .from("v3_buxur_restaurant_settings")
    .update({
      ...defaultSettings,
      colors: defaultColors,
      hours: defaultHours,
      order_types: defaultOrderTypes,
    })
    .eq("id", 1);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function saveReservationSettings(input: {
  duration_minutes: number;
  max_guests: number;
  max_covers_per_slot: number;
  lead_time_minutes: number;
  cancellation_hours: number;
  slot_minutes: number;
  open_days: number[];
}) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase.from("v3_buxur_reservation_settings").update(input).eq("id", 1);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function blockDate(input: { date: string; reason: string }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase.from("v3_buxur_blocked_dates").insert({
    blocked_on: input.date,
    reason: input.reason,
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function unblockDate(id: number) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase.from("v3_buxur_blocked_dates").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function blockSlot(input: { date: string; time: string; reason: string }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase.from("v3_buxur_blocked_slots").insert({
    blocked_on: input.date,
    slot_time: input.time,
    reason: input.reason,
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function unblockSlot(id: number) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase.from("v3_buxur_blocked_slots").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function saveCampaign(input: Record<string, unknown> & { id?: number }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const row = {
    title: String(input.title ?? "").trim(),
    description: String(input.description ?? ""),
    stamps_required: Number(input.stamps_required),
    min_purchase: Number(input.min_purchase),
    stamps_per_qualifying: Number(input.stamps_per_qualifying),
    award_mode: input.award_mode === "per_visit" ? "per_visit" : "per_purchase",
    max_stamps_per_transaction: Number(input.max_stamps_per_transaction),
    reward_title: String(input.reward_title ?? "").trim(),
    reward_description: String(input.reward_description ?? ""),
    reward_valid_days: Number(input.reward_valid_days),
    starts_on: input.starts_on || null,
    ends_on: input.ends_on || null,
    is_active: Boolean(input.is_active),
    is_example: Boolean(input.is_example),
    eligible_category_ids: Array.isArray(input.eligible_category_ids) ? input.eligible_category_ids : [],
  };
  if (row.is_active) {
    let clear = auth.supabase.from("v3_buxur_loyalty_campaigns").update({ is_active: false }).eq("is_active", true);
    if (input.id) clear = clear.neq("id", input.id);
    const { error: clearError } = await clear;
    if (clearError) return fail(clearError.message);
  }
  const query = input.id
    ? auth.supabase.from("v3_buxur_loyalty_campaigns").update(row).eq("id", input.id).select("id").single()
    : auth.supabase.from("v3_buxur_loyalty_campaigns").insert(row).select("id").single();
  const { data, error } = await query;
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const, id: data.id as number };
}

export async function uploadCampaignReward(formData: FormData) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const file = formData.get("file");
  const campaignId = Number(formData.get("campaignId"));
  if (!Number.isInteger(campaignId) || campaignId < 1) return fail("Əvvəl kampaniyanı saxlayın.");
  if (!(file instanceof File) || file.size === 0) return fail("Şəkil seçilməyib.");
  if (file.size > 5_000_000) return fail("Fayl 5 MB-dan böyükdür.");
  if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) return fail("Yalnız JPEG, PNG, WEBP və ya AVIF.");
  const ext = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
  const path = `rewards/campaign-${campaignId}-${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await auth.supabase.storage.from("v3-buxur-assets").upload(path, new Uint8Array(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (uploadError) return fail(uploadError.message);
  const { data: campaign } = await auth.supabase.from("v3_buxur_loyalty_campaigns").select("reward_image_path").eq("id", campaignId).maybeSingle();
  const { error } = await auth.supabase.from("v3_buxur_loyalty_campaigns").update({ reward_image_path: path }).eq("id", campaignId);
  if (error) {
    await auth.supabase.storage.from("v3-buxur-assets").remove([path]);
    return fail(error.message);
  }
  if (campaign?.reward_image_path) await auth.supabase.storage.from("v3-buxur-assets").remove([campaign.reward_image_path]);
  refresh();
  return { ok: true as const, path };
}

export async function saveTranslation(input: { key: string; az: string; en: string; ru: string }) {
  const auth = await gate("manager");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase.from("v3_buxur_translations").upsert(
    { namespace: "ui", key: input.key, az: input.az, en: input.en, ru: input.ru },
    { onConflict: "namespace,key" },
  );
  if (error) return fail(error.message);
  refresh();
  return { ok: true as const };
}

export async function createStaffAccount(input: { name: string; email: string; password: string; role: "manager" | "staff" }) {
  const auth = await gate("owner");
  if ("error" in auth) return fail(auth.error);
  if (input.password.length < 8) return fail("Şifrə ən azı 8 simvol olmalıdır.");
  const admin = createAdminClient();
  if (!admin) {
    return fail("SUPABASE_SERVICE_ROLE_KEY yazılmayıb. İşçi hesabı yaradılmadı.");
  }
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email.trim(),
    password: input.password,
    email_confirm: true,
  });
  if (error || !data.user) return fail(error?.message ?? "Auth istifadəçisi yaradılmadı.");
  const { error: insertError } = await auth.supabase.from("v3_buxur_staff").insert({
    user_id: data.user.id,
    name: input.name.trim(),
    role: input.role,
    is_active: true,
  });
  if (insertError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return fail(insertError.message);
  }
  refresh();
  return { ok: true as const };
}

export async function setStaffActive(input: { id: number; is_active: boolean; role: "owner" | "manager" | "staff" }) {
  const auth = await gate("owner");
  if ("error" in auth) return fail(auth.error);
  const { error } = await auth.supabase
    .from("v3_buxur_staff")
    .update({ is_active: input.is_active, role: input.role })
    .eq("id", input.id);
  if (error) return fail(mapError(error.message, auth.lang));
  refresh();
  return { ok: true as const };
}
