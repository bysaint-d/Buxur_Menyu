export function publicSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export function siteUrl() {
  const url = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ?? "";
  return url || null;
}

export function isLocalSite(url: string) {
  return /localhost|127\.0\.0\.1/i.test(url);
}

export function assetUrl(path: string | null | undefined) {
  if (!path) return null;
  if (path.startsWith("/") || path.startsWith("http://") || path.startsWith("https://")) return path;
  const env = publicSupabase();
  if (!env) return null;
  return `${env.url}/storage/v1/object/public/v3-buxur-assets/${path}`;
}
