import { cache } from "react";
import { cookies } from "next/headers";
import { buildCatalog, featuredSlugs } from "@/data/catalog.mjs";
import imageManifest from "@/data/menu-images.json";
import { defaultSettings } from "@/lib/defaults";
import { assetUrl } from "@/lib/env";
import { isLang, type Lang, type Pack } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export type VariantView = { id: string; name: string; price: number; available: boolean };
export type ProductView = {
  id: string;
  slug: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  name: string;
  description: string;
  price: number | null;
  imageUrl: string | null;
  imagePath: string | null;
  imageStatus: "ready" | "pending" | "missing";
  imageFocus: string;
  available: boolean;
  variants: VariantView[];
};
export type CategoryView = { id: string; slug: string; name: string; products: ProductView[] };
export type SettingsView = typeof defaultSettings & { id?: number };
export type GalleryItem = { id: string; path: string; alt: string; url: string | null };
export type CampaignView = {
  id: number;
  title: string;
  description: string;
  stamps_required: number;
  min_purchase: number;
  stamps_per_qualifying: number;
  award_mode: string;
  max_stamps_per_transaction: number;
  reward_title: string;
  reward_description: string;
  reward_image_path: string | null;
  reward_valid_days: number;
  starts_on: string | null;
  ends_on: string | null;
  is_active: boolean;
  is_example: boolean;
  eligible_category_ids: number[];
};

type DbCategory = {
  id: number;
  slug: string;
  name_az: string;
  name_en: string | null;
  name_ru: string | null;
  sort: number;
  is_published: boolean;
  v3_buxur_products: DbProduct[] | null;
};
type DbProduct = {
  id: number;
  slug: string;
  name_az: string;
  name_en: string | null;
  name_ru: string | null;
  description_az: string | null;
  description_en: string | null;
  description_ru: string | null;
  price: number | string | null;
  image_path: string | null;
  image_status: "ready" | "pending" | "missing";
  image_focus: string | null;
  is_available: boolean;
  sort: number;
  v3_buxur_product_variants: DbVariant[] | null;
};
type DbVariant = {
  id: number;
  name_az: string;
  name_en: string | null;
  name_ru: string | null;
  price: number | string;
  is_available: boolean;
  sort: number;
};

function num(value: number | string | null | undefined) {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function pickText(lang: Lang, az: string, en?: string | null, ru?: string | null) {
  if (lang === "en" && en?.trim()) return en;
  if (lang === "ru" && ru?.trim()) return ru;
  return az;
}

export async function currentLang(): Promise<Lang> {
  const jar = await cookies();
  const value = jar.get("buxur_lang")?.value;
  return isLang(value) ? value : "az";
}

const reviewImages = imageManifest as Record<string, "pending" | "ready">;

function catalogImage(
  slug: string,
  databaseStatus: "ready" | "pending" | "missing",
  databasePath: string | null,
  focus: string | null,
) {
  const imageFocus = focus && /^\d{1,3}% \d{1,3}%$/.test(focus) ? focus : "50% 50%";
  if (databaseStatus === "ready" && databasePath) {
    return { imageUrl: assetUrl(databasePath), imagePath: databasePath, imageStatus: "ready" as const, imageFocus };
  }
  const review = reviewImages[slug];
  if (review) {
    return { imageUrl: `/menu/${slug}.jpg`, imagePath: null, imageStatus: review, imageFocus };
  }
  return { imageUrl: null, imagePath: databasePath, imageStatus: databaseStatus, imageFocus };
}

function localMenu(): CategoryView[] {
  return (buildCatalog() as {
    slug: string;
    name: string;
    products: {
      slug: string;
      name: string;
      price: number | null;
      description: string;
      variants: { slug: string; name: string; price: number }[];
    }[];
  }[]).map((category) => ({
    id: category.slug,
    slug: category.slug,
    name: category.name,
    products: category.products.map((product) => ({
      id: product.slug,
      slug: product.slug,
      categoryId: category.slug,
      categorySlug: category.slug,
      categoryName: category.name,
      name: product.name,
      description: "",
      price: product.price,
      ...catalogImage(product.slug, "missing", null, null),
      available: true,
      variants: product.variants.map((variant) => ({
        id: `${product.slug}:${variant.slug}`,
        name: variant.name,
        price: variant.price,
        available: true,
      })),
    })),
  }));
}

function mapMenu(rows: DbCategory[], lang: Lang): CategoryView[] {
  return [...rows]
    .sort((a, b) => a.sort - b.sort)
    .map((category) => ({
      id: String(category.id),
      slug: category.slug,
      name: pickText(lang, category.name_az, category.name_en, category.name_ru),
      products: [...(category.v3_buxur_products ?? [])]
        .sort((a, b) => a.sort - b.sort)
        .map((product) => ({
          id: String(product.id),
          slug: product.slug,
          categoryId: String(category.id),
          categorySlug: category.slug,
          categoryName: pickText(lang, category.name_az, category.name_en, category.name_ru),
          name: pickText(lang, product.name_az, product.name_en, product.name_ru),
          description: pickText(lang, product.description_az ?? "", product.description_en, product.description_ru),
          price: num(product.price),
          ...catalogImage(product.slug, product.image_status, product.image_path, product.image_focus),
          available: product.is_available,
          variants: [...(product.v3_buxur_product_variants ?? [])]
            .sort((a, b) => a.sort - b.sort)
            .map((variant) => ({
              id: String(variant.id),
              name: pickText(lang, variant.name_az, variant.name_en, variant.name_ru),
              price: Number(variant.price),
              available: variant.is_available,
            })),
        })),
    }));
}

function normalizeSettings(row: Record<string, unknown>): SettingsView {
  const colors = { ...defaultSettings.colors, ...(row.colors as object) };
  const homepage = { ...defaultSettings.homepage, ...(row.homepage as object) };
  return {
    ...defaultSettings,
    ...(row as object),
    colors,
    homepage,
    hours: Array.isArray(row.hours) ? (row.hours as SettingsView["hours"]) : defaultSettings.hours,
    order_types: Array.isArray(row.order_types)
      ? (row.order_types as SettingsView["order_types"])
      : defaultSettings.order_types,
  } as SettingsView;
}

async function loadPublicUncached() {
  const lang = await currentLang();
  const supabase = await createClient();
  if (!supabase) {
    const settings = structuredClone(defaultSettings);
    settings.homepage.featured_slugs = featuredSlugs();
    return {
      ok: true as const,
      source: "local" as const,
      lang,
      settings,
      menu: localMenu(),
      gallery: [] as GalleryItem[],
      campaign: null as CampaignView | null,
      pack: {} as Pack,
      error: null as string | null,
    };
  }

  const [settingsRes, menuRes, galleryRes, campaignRes, translationRes] = await Promise.all([
    supabase.from("v3_buxur_restaurant_settings").select("*").eq("id", 1).maybeSingle(),
    supabase
      .from("v3_buxur_categories")
      .select(
        "id,slug,name_az,name_en,name_ru,sort,is_published,v3_buxur_products(id,slug,name_az,name_en,name_ru,description_az,description_en,description_ru,price,image_path,image_status,image_focus,is_available,sort,v3_buxur_product_variants(id,name_az,name_en,name_ru,price,is_available,sort))",
      )
      .order("sort"),
    supabase.from("v3_buxur_gallery").select("id,path,alt,sort").order("sort"),
    supabase
      .from("v3_buxur_loyalty_campaigns")
      .select(
        "id,title,description,stamps_required,min_purchase,stamps_per_qualifying,award_mode,max_stamps_per_transaction,reward_title,reward_description,reward_image_path,reward_valid_days,starts_on,ends_on,is_active,is_example,eligible_category_ids",
      )
      .eq("is_active", true)
      .maybeSingle(),
    supabase.from("v3_buxur_translations").select("key,az,en,ru").eq("namespace", "ui"),
  ]);

  const error = settingsRes.error?.message || menuRes.error?.message || galleryRes.error?.message;
  if (error || !settingsRes.data) {
    return {
      ok: false as const,
      source: "database" as const,
      lang,
      settings: defaultSettings,
      menu: [] as CategoryView[],
      gallery: [] as GalleryItem[],
      campaign: null as CampaignView | null,
      pack: {} as Pack,
      error: error ?? "Restaurant settings row is missing.",
    };
  }

  const pack: Pack = {};
  for (const row of translationRes.data ?? []) {
    pack[row.key as keyof Pack] = { az: row.az ?? undefined, en: row.en ?? undefined, ru: row.ru ?? undefined };
  }

  return {
    ok: true as const,
    source: "database" as const,
    lang,
    settings: normalizeSettings(settingsRes.data),
    menu: mapMenu((menuRes.data ?? []) as DbCategory[], lang),
    gallery: (galleryRes.data ?? []).map((item) => ({
      id: String(item.id),
      path: item.path,
      alt: item.alt,
      url: assetUrl(item.path),
    })),
    campaign: campaignRes.data
      ? {
          ...campaignRes.data,
          min_purchase: Number(campaignRes.data.min_purchase),
          eligible_category_ids: campaignRes.data.eligible_category_ids ?? [],
        }
      : null,
    pack,
    error: campaignRes.error?.message ?? translationRes.error?.message ?? null,
  };
}

export const loadPublic = cache(loadPublicUncached);

export async function sessionUser() {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: typeof data.claims.email === "string" ? data.claims.email : "" };
}

export async function myStaff() {
  const supabase = await createClient();
  const user = await sessionUser();
  if (!supabase || !user) return null;
  const { data } = await supabase
    .from("v3_buxur_staff")
    .select("id,name,role,is_active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data?.is_active) return null;
  return { ...data, userId: user.id, email: user.email };
}
