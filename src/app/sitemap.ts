import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || "https://buxur-dev.pages.dev").replace(/\/$/, "");
  return ["", "/menyu", "/rezervasiya", "/loyalliq", "/elaqe", "/hesab"].map((path) => ({
    url: `${origin}${path}`,
    changeFrequency: "weekly",
    priority: path === "" ? 1 : 0.7,
  }));
}
