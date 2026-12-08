import type { Metadata } from "next";
import Link from "next/link";
import { AuthForms } from "@/components/account-forms";
import { BackHeader } from "@/components/back-header";
import { loadPublic, sessionUser } from "@/lib/data";
import { translate } from "@/lib/i18n";

export const metadata: Metadata = { title: "Ştamp kartı" };

export default async function LoyaltyPage() {
  const [pub, user] = await Promise.all([loadPublic(), sessionUser()]);
  const t = (key: Parameters<typeof translate>[1]) => translate(pub.lang, key, pub.pack);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:px-8">
      <BackHeader name={pub.settings.name} title={t("card_title")} />
      <div className="space-y-4 px-4 pt-4">
      <p className="text-sm text-muted">{pub.campaign ? `${pub.campaign.stamps_required} · ${pub.campaign.reward_title}` : t("campaign_none")}</p>
      {pub.campaign?.is_example ? <p className="text-sm text-brand">Nümunə kampaniya aktivdir.</p> : null}
      {user ? <Link className="btn btn-brand inline-flex items-center" href="/hesab">{t("account")}</Link> : <div className="tile p-4"><AuthForms /></div>}
      </div>
    </div>
  );
}
