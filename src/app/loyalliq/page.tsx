import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { AuthForms, CustomerSetupForm, RedeemButton } from "@/components/account-forms";
import { BackHeader } from "@/components/back-header";
import { loadPublic, sessionUser } from "@/lib/data";
import { assetUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Buxur Stamp Club" };

const dateLabel = (value: string | null | undefined) => value
  ? new Date(`${value.slice(0, 10)}T00:00:00+04:00`).toLocaleDateString("az-AZ", { timeZone: "Asia/Baku", day: "numeric", month: "long", year: "numeric" })
  : "Müddətsiz";

export default async function LoyaltyPage() {
  const [pub, user, supabase] = await Promise.all([loadPublic(), sessionUser(), createClient()]);
  const campaign = pub.campaign;
  const required = campaign?.stamps_required ?? 10;
  let customer: { id: number; name: string } | null = null;
  let card: { id: number; public_code: string; stamp_balance: number } | null = null;
  let rewards: { id: number; title: string; description: string; status: string; expires_at: string | null; redemption_token: string | null }[] = [];
  let history: { id: number; stamps: number; reason: string; created_at: string }[] = [];
  if (user && supabase) {
    const { data } = await supabase.from("v3_buxur_customers").select("id,name").eq("user_id", user.id).maybeSingle();
    customer = data;
    if (customer) {
      const { data: cardData } = await supabase.from("v3_buxur_loyalty_cards").select("id,public_code,stamp_balance").eq("customer_id", customer.id).maybeSingle();
      card = cardData;
      if (card) {
        const [rewardResult, historyResult] = await Promise.all([
          supabase.from("v3_buxur_rewards").select("id,title,description,status,expires_at,redemption_token").eq("card_id", card.id).order("id", { ascending: false }).limit(100),
          supabase.from("v3_buxur_stamp_transactions").select("id,stamps,reason,created_at").eq("card_id", card.id).order("created_at", { ascending: false }).limit(20),
        ]);
        rewards = rewardResult.data ?? [];
        history = historyResult.data ?? [];
      }
    }
  }
  const balance = card?.stamp_balance ?? 0;
  const remainder = required ? balance % required : 0;
  const remaining = Math.max(0, required - remainder);
  const qr = card && supabase ? await QRCode.toDataURL(`buxur:card:${card.public_code}`, { margin: 1, width: 280, color: { dark: "#241a13", light: "#f7f1e7" } }) : null;
  const rewardQr = rewards.find((reward) => reward.status === "redemption_pending" && reward.redemption_token);
  const rewardImage = rewardQr?.redemption_token ? await QRCode.toDataURL(`buxur:reward:${rewardQr.redemption_token}`, { margin: 1, width: 260, color: { dark: "#241a13", light: "#f7f1e7" } }) : null;
  const activeRewards = rewards.filter((reward) => ["unlocked", "redemption_pending"].includes(reward.status));
  const completedRewards = rewards.filter((reward) => ["redeemed", "expired"].includes(reward.status));
  const rewardImageUrl = campaign ? assetUrl(campaign.reward_image_path) : null;

  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-4 py-6 sm:px-6 md:py-10">
      <BackHeader name={pub.settings.name} title="Buxur Stamp Club" />
      <section className="rise mt-6 grid gap-5 lg:grid-cols-[1.05fr_.95fr] lg:items-stretch">
        <div className="flex flex-col justify-between rounded-[26px] bg-[#211a15] p-6 text-[#f7f1e7] shadow-xl sm:p-9">
          <div><p className="text-xs uppercase tracking-[.25em] text-[#d0b77a]">Buxur · Loyalty</p>
            <p className="mt-7 text-sm text-[#e0d5c6]">{customer ? `Xoş gəlmisiniz, ${customer.name}` : "Hər ziyarətiniz Buxur-a daha da yaxınlaşdırsın."}</p>
            <h1 className="mt-2 max-w-xl font-serif text-4xl leading-tight sm:text-5xl">Yaxşı anlarınız<br />mükafat gətirir.</h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-[#d3c8b8]">{campaign?.description || "Buxur-da hər uyğun ziyarət üçün ştamp qazanın. Kartınızı növbəti səfərinizdə təqdim edin."}</p>
          </div>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-white/15 pt-5">
            <div><p className="text-xs uppercase tracking-[.16em] text-[#cbb98d]">{campaign ? campaign.title : "Sizin Stamp Club kartınız"}</p><p className="mt-2 text-2xl">{card ? `${balance} ştamp` : "10 ştamp · 1 mükafat"}</p></div>
            <span className="rounded-full border border-[#c9ad70]/60 px-3 py-1.5 text-xs text-[#e0cd9f]">{campaign ? "Stamp Club" : "Qoşulun"}</span>
          </div>
        </div>
        <div className="card flex flex-col justify-between p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-[.2em] text-brand">Stamp Club card</p><h2 className="mt-2 font-serif text-3xl">Hər ştamp bir addım.</h2></div><span aria-hidden className="text-3xl text-[#b39350]">✳</span></div>
          {card ? <>
            <div className="mt-7 grid grid-cols-5 gap-3 sm:gap-4" aria-label={`${remainder} / ${required} ştamp`}>
              {Array.from({ length: required }, (_, index) => <span key={index} className={`stamp club-stamp ${index < remainder ? "on" : ""}`}>{index < remainder ? "✳" : <span className="text-[10px]">{String(index + 1).padStart(2, "0")}</span>}</span>)}
            </div>
            <div className="mt-5 flex items-end justify-between gap-3"><p className="text-sm text-muted">Növbəti mükafata<br /><strong className="text-ink">{remaining} ştamp qalıb</strong></p><p className="text-right text-sm text-muted">{remainder} / {required}<br />{campaign?.reward_title || "Mükafat"}</p></div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#e8dece]"><div className="h-full rounded-full bg-[#9b7b40] transition-all" style={{ width: `${Math.min(100, (remainder / required) * 100)}%` }} /></div>
            {qr ? <div className="mt-5 flex items-center gap-4 rounded-2xl bg-[#f1e9dc] p-3"><img src={qr} alt="Ştamp kartınızın QR kodu" className="h-20 w-20 rounded-lg" /><p className="text-xs leading-5 text-muted">Hər sifarişdən sonra personalınıza QR kodunuzu göstərin.<br /><span className="text-ink">Kart · {card.public_code.slice(0, 8)}</span></p></div> : null}
          </> : <div className="mt-7 rounded-2xl bg-[#f1e9dc] p-5"><p className="text-sm font-medium">Loyallıq yolunuz ilk ştampla başlayır.</p><p className="mt-2 text-sm leading-6 text-muted">Hesab yaradın, sifarişinizdən sonra QR kodunuzu personalımıza göstərin. Ştamplar hesabınıza avtomatik bağlanır və yalnız siz görə bilərsiniz.</p><Link className="btn btn-brand mt-4 inline-flex items-center" href="/hesab">Hesabınıza keçin</Link></div>}
        </div>
      </section>

      {campaign ? <section className="mt-7 grid gap-4 md:grid-cols-[1fr_.72fr]">
        <article className="card flex gap-4 p-5 sm:p-6">{rewardImageUrl ? <img src={rewardImageUrl} alt={campaign.reward_title} className="hidden h-28 w-28 rounded-xl object-cover sm:block" /> : null}<div><p className="text-xs uppercase tracking-[.18em] text-brand">Növbəti mükafat</p><h2 className="mt-1 font-serif text-2xl">{campaign.reward_title}</h2><p className="mt-2 text-sm leading-6 text-muted">{campaign.reward_description || "Kampaniyada göstərilən sayda ştamp toplayın."}</p>{campaign.ends_on ? <p className="mt-3 text-xs text-muted">Kampaniya bitir: {dateLabel(campaign.ends_on)}</p> : null}</div></article>
        <article className="card p-5 sm:p-6"><p className="text-xs uppercase tracking-[.18em] text-brand">Şərtlər</p><ul className="mt-3 space-y-2 text-sm text-muted"><li>Hər uyğun {campaign.award_mode === "per_visit" ? "ziyarətə" : "alışa"} görə {campaign.stamps_per_qualifying} ştamp.</li><li>Minimum alış: {Number(campaign.min_purchase).toFixed(2)} AZN.</li><li>Mükafat etibarlıdır: {campaign.reward_valid_days} gün.</li>{campaign.starts_on ? <li>Başlayır: {dateLabel(campaign.starts_on)}</li> : null}</ul></article>
      </section> : <section className="mt-7 rounded-2xl border border-dashed border-[#bda36f] bg-[#f6f0e6] p-5 text-sm leading-6 text-muted">Yeni Stamp Club kampaniyası hazırlanır. Hesab yaradaraq yeniliklərdən xəbərdar olun.</section>}

      {user && customer ? <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <section className="card p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><h2 className="font-serif text-2xl">Mükafatlarınız</h2><Link href="/hesab" className="text-sm text-brand">Hesab ayarları →</Link></div>
          {activeRewards.length ? <ul className="mt-4 grid gap-3">{activeRewards.map((reward) => <li key={reward.id} className="rounded-xl border border-line p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{reward.title}</p>{reward.description ? <p className="mt-1 text-sm text-muted">{reward.description}</p> : null}</div><span className="rounded-full bg-[#eee4d3] px-2.5 py-1 text-xs">{reward.status === "unlocked" ? "Əldə edilib" : "İstifadəyə hazır"}</span></div>{reward.expires_at ? <p className="mt-2 text-xs text-muted">Etibarlıdır: {dateLabel(reward.expires_at)}</p> : null}{reward.status === "unlocked" ? <RedeemButton rewardId={reward.id} /> : null}</li>)}</ul> : <p className="mt-4 text-sm text-muted">İlk mükafatınız ştamp kartı tamamlandıqda burada görünəcək.</p>}
          {rewardImage ? <div className="mt-4 flex items-center gap-4"><img src={rewardImage} alt="Mükafat QR kodu" className="w-28 rounded-lg" /><p className="text-sm text-muted">Təsdiq üçün bu kodu personalımıza göstərin. Kod 15 dəqiqə keçərlidir.</p></div> : null}
          {completedRewards.length ? <details className="mt-4 border-t border-line pt-3"><summary className="cursor-pointer text-sm">İstifadə olunmuş və bitmiş mükafatlar ({completedRewards.length})</summary><ul className="mt-2 space-y-2 text-sm text-muted">{completedRewards.map((reward) => <li key={reward.id}>{reward.title} · {reward.status === "redeemed" ? "İstifadə olunub" : "Müddəti bitib"}</li>)}</ul></details> : null}
        </section>
        <section className="card p-5 sm:p-6"><h2 className="font-serif text-2xl">Loyallıq tarixçəsi</h2>{history.length ? <ol className="mt-3 divide-y divide-line">{history.map((row) => <li key={row.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span><span className="block">{row.reason === "award" ? "Alış üçün ştamp" : row.reason}</span><time className="text-xs text-muted">{new Date(row.created_at).toLocaleString("az-AZ", { timeZone: "Asia/Baku", dateStyle: "medium", timeStyle: "short" })}</time></span><strong>{row.stamps > 0 ? `+${row.stamps}` : row.stamps}</strong></li>)}</ol> : <div className="mt-4 rounded-xl bg-[#f1e9dc] p-4 text-sm leading-6 text-muted">Hələ ştamp tarixçəniz yoxdur. Növbəti ziyarətinizdə QR kodunuzu personalımıza göstərin; hər uyğun alış hesabınıza ştamp əlavə edir.</div>}</section>
      </div> : user ? <section className="mt-8"><div className="card mx-auto max-w-xl p-5"><CustomerSetupForm /></div></section> : <section className="mt-8 grid gap-4 md:grid-cols-[.8fr_1.2fr]"><div><p className="text-xs uppercase tracking-[.2em] text-brand">Club-a qoşulun</p><h2 className="mt-2 font-serif text-3xl">Yaxşılıqlarınızı toplayın.</h2><p className="mt-3 text-sm leading-6 text-muted">Hesab yaradaraq ştamp kartınızı, mükafatları və tarixçənizi bir yerdə görün.</p></div><div className="card p-5"><AuthForms /></div></section>}
    </main>
  );
}
