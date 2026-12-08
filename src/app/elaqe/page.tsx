import type { Metadata } from "next";
import { BackHeader } from "@/components/back-header";
import { isAlwaysOpen } from "@/lib/defaults";
import { loadPublic } from "@/lib/data";
import { translate } from "@/lib/i18n";

export const metadata: Metadata = { title: "Əlaqə" };

const days = {
  az: ["Bazar", "Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  ru: ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"],
};

export default async function ContactPage() {
  const pub = await loadPublic();
  const t = (key: Parameters<typeof translate>[1]) => translate(pub.lang, key, pub.pack);
  const settings = pub.settings;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:px-8">
      <BackHeader name={settings.name} title={t("contact")} />
      <div className="space-y-4 px-5 pt-5">
        <p className="text-sm text-muted">{settings.address}</p>
        <a className="tile flex min-h-14 items-center px-4 font-medium" href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`}>{settings.phone}</a>
        {settings.hours_confirmed ? (
          isAlwaysOpen(settings.hours) ? <p className="text-sm">{t("hours")}: {t("hours_always")}</p> : (
            <ul className="text-sm text-muted">
              {settings.hours.map((row) => <li key={row.dow} className="flex justify-between py-1"><span>{days[pub.lang][row.dow]}</span><span>{row.closed ? "—" : `${row.open}–${row.close}`}</span></li>)}
            </ul>
          )
        ) : <p className="text-sm text-muted">{t("hours_draft")}</p>}
        <div className="flex flex-wrap gap-2">
          {settings.map_url ? <a className="inline-flex min-h-11 items-center rounded-[11px] bg-surface px-4 text-sm" href={settings.map_url}>{t("directions")}</a> : null}
          {settings.instagram ? <a className="inline-flex min-h-11 items-center rounded-[11px] bg-surface px-4 text-sm" href={settings.instagram}>{t("instagram")}</a> : null}
          {settings.whatsapp ? <a className="inline-flex min-h-11 items-center rounded-[11px] bg-surface px-4 text-sm" href={`https://wa.me/${settings.whatsapp.replace(/\D/g, "")}`}>{t("whatsapp")}</a> : null}
        </div>
      </div>
    </div>
  );
}
