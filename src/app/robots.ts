import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://buxur-dev.pages.dev";
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin_buxur"] },
    sitemap: `${origin.replace(/\/$/, "")}/sitemap.xml`,
  };
}
