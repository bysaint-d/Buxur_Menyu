import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isAlwaysOpen } from "@/lib/defaults";
import { loadPublic, sessionUser, type ProductView } from "@/lib/data";
import { priceLabel } from "@/lib/rules.mjs";
import { translate } from "@/lib/i18n";

const days = {
  az: ["Bazar", "Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  ru: ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"],
};

export default async function HomePage() {
  const pub = await loadPublic();
  const t = (key: Parameters<typeof translate>[1]) => translate(pub.lang, key, pub.pack);
  const settings = pub.settings;
  const products = pub.menu.flatMap((category) => category.products);
  const featured = (settings.homepage.featured_slugs.length ? settings.homepage.featured_slugs : [
    "avropa-metbexi-lokum-steyk",
    "salatlar-sezar-salat-toyuq-krevet",
    "desert-san-sebastian",
    "sac-quzu-eti-ile-sac",
  ])
    .map((slug) => products.find((item) => item.slug === slug))
    .filter((item): item is ProductView => Boolean(item))
    .slice(0, 4);
  const phoneHref = `tel:${settings.phone.replace(/[^\d+]/g, "")}`;
  const whatsapp = settings.whatsapp ? `https://wa.me/${settings.whatsapp.replace(/\D/g, "")}` : "";
  const hoursLabel = !settings.hours_confirmed
    ? t("hours_draft")
    : isAlwaysOpen(settings.hours)
      ? t("hours_always")
      : settings.hours.filter((row) => !row.closed).slice(0, 1).map((row) => `${days[pub.lang][row.dow]} ${row.open}–${row.close}`).join("");
  const user = await sessionUser();
  let balance: number | null = null;
  if (user) {
    const supabase = await createClient();
    const customer = supabase
      ? (await supabase.from("v3_buxur_customers").select("id").eq("user_id", user.id).maybeSingle()).data
      : null;
    if (customer && supabase) {
      const card = (await supabase.from("v3_buxur_loyalty_cards").select("stamp_balance").eq("customer_id", customer.id).maybeSingle()).data;
      balance = card?.stamp_balance ?? null;
    }
  }

  return (
    <div>
      <section className="bg-[#1c2008] text-[#f4ecd8]">
        <div className="mx-auto flex max-w-xl flex-col items-center px-4 pb-8 pt-8 text-center md:pb-10 md:pt-10">
          <img src="/brand/mark.png" alt={settings.name} className="w-[min(78vw,380px)] rounded-full" />
          <h1 className="sr-only">{settings.name}</h1>
          <p className="mt-5 text-sm">{settings.address}</p>
          <p className="mt-1 text-sm tracking-[0.22em] text-[#d4b56a]">{hoursLabel}</p>
          {settings.homepage.intro || settings.description ? (
            <p className="mt-3 max-w-md text-sm text-[#f4ecd8]/80">{settings.homepage.intro || settings.description}</p>
          ) : null}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link className="inline-flex min-h-11 items-center rounded-[11px] bg-[#d4b56a] px-4 text-sm font-medium text-[#1c2008]" href="/menyu">{t("menu_explore")}</Link>
            <Link className="inline-flex min-h-11 items-center rounded-[11px] border border-[#d4b56a] px-4 text-sm text-[#f4ecd8]" href="/rezervasiya">{t("nav_reserve")}</Link>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
            <a className="inline-flex min-h-11 items-center" href={phoneHref}>{settings.phone}</a>
            {whatsapp ? <a className="inline-flex min-h-11 items-center" href={whatsapp} rel="noopener noreferrer">{t("whatsapp")}</a> : null}
            {settings.instagram ? (
              <a className="inline-flex min-h-11 items-center gap-2" href={settings.instagram} rel="noopener noreferrer">
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" /></svg>
                Instagram
              </a>
            ) : null}
            {settings.map_url ? <a className="inline-flex min-h-11 items-center" href={settings.map_url} rel="noopener noreferrer">{t("directions")}</a> : null}
          </div>
        </div>
      </section>

      {settings.homepage.show_featured && featured.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 py-10 md:px-8">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className="text-3xl md:text-4xl">{t("featured")}</h2>
            <Link href="/menyu" className="text-sm font-semibold text-brand">{t("nav_menu")}</Link>
          </div>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((item) => (
              <li key={item.slug}>
                <Link href="/menyu" className="group block">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="aspect-[4/5] w-full object-cover" style={{ objectPosition: item.imageFocus }} />
                  ) : null}
                  <span className="mt-3 block text-xs uppercase tracking-wide text-muted">{item.categoryName}</span>
                  <span className="mt-1 block font-medium">{item.name}</span>
                  <span className="mt-1 block font-semibold text-brand">{priceLabel(item)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {settings.homepage.show_loyalty ? (
        <section className="mx-auto max-w-6xl px-4 pb-8 md:px-8">
          <div className="grid gap-6 bg-brand px-6 py-8 text-bg md:grid-cols-[1.4fr_1fr] md:px-10">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-bg/70">{settings.name}</p>
              <h2 className="mt-3 text-4xl text-bg">{t("card_title")}</h2>
              <p className="mt-3 max-w-md text-sm text-bg/80">
                {pub.campaign ? `${pub.campaign.title}. ${pub.campaign.stamps_required} · ${pub.campaign.reward_title}` : t("campaign_none")}
              </p>
              {balance != null ? <p className="mt-4 text-sm">{t("stamps")}: {balance}</p> : null}
            </div>
            <div className="flex items-end">
              <Link className="btn inline-flex items-center bg-bg text-ink" href={user ? "/hesab" : "/loyalliq"}>{t("stamp_cta")}</Link>
            </div>
          </div>
        </section>
      ) : null}

      {settings.homepage.show_gallery && pub.gallery.length > 0 ? (
        <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 pb-16 md:grid-cols-4 md:px-8">
          {pub.gallery.map((item) => (
            <li key={item.id}>{item.url ? <img src={item.url} alt={item.alt || settings.name} className="aspect-[4/3] w-full object-cover" loading="lazy" /> : null}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
