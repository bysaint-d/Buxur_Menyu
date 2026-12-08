import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import { SiteProviders } from "@/components/site";
import { loadPublic } from "@/lib/data";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-inter" });
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], variable: "--font-serif" });

export async function generateMetadata(): Promise<Metadata> {
  const pub = await loadPublic();
  const description = `${pub.settings.name}. ${pub.settings.address}. ${pub.settings.phone}`;
  return {
    title: { default: pub.settings.name, template: `%s · ${pub.settings.name}` },
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://buxur-dev.pages.dev"),
    description,
    openGraph: { title: pub.settings.name, description, type: "website", locale: "az_AZ" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const pub = await loadPublic();
  const colors = pub.settings.colors;
  return (
    <html lang={pub.lang} data-type={pub.settings.typography} className={`${inter.variable} ${fraunces.variable}`}>
      <body
        className="min-h-dvh antialiased"
        style={{
          ["--bg" as string]: colors.bg,
          ["--ink" as string]: colors.ink,
          ["--muted" as string]: colors.muted,
          ["--surface" as string]: colors.surface,
          ["--brand" as string]: colors.brand,
        }}
      >
        <SiteProviders lang={pub.lang} pack={pub.pack} settings={pub.settings} source={pub.ok ? pub.source : "database"}>
          {pub.error ? <p className="mx-auto max-w-5xl px-4 pt-4 text-sm text-brand" role="alert">{pub.error}</p> : null}
          {children}
        </SiteProviders>
      </body>
    </html>
  );
}
