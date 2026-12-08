import type { Metadata } from "next";
import QRCode from "qrcode";
import { AuthForms, CustomerSetupForm, ProfileForm, RedeemButton } from "@/components/account-forms";
import { BackHeader } from "@/components/back-header";
import { signOut } from "@/lib/actions/guest";
import { loadPublic, sessionUser } from "@/lib/data";
import { translate } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Hesab" };
const orderStatus = (status: string) => ({ pending: "Yeni", accepted: "Qəbul edildi", preparing: "Hazırlanır", ready: "Hazırdır", completed: "Tamamlandı", rejected: "Ləğv edildi", cancelled: "Ləğv edildi" }[status] ?? status);

export default async function AccountPage() {
  const [pub, user] = await Promise.all([loadPublic(), sessionUser()]);
  const t = (key: Parameters<typeof translate>[1]) => translate(pub.lang, key, pub.pack);
  const supabase = await createClient();
  if (!user || !supabase) {
    return <div><BackHeader name={pub.settings.name} title={t("account")} /><div className="px-4 pt-4"><div className="tile p-4"><AuthForms /></div></div></div>;
  }
  const { data: customer } = await supabase.from("v3_buxur_customers").select("id,name,phone,email").eq("user_id", user.id).maybeSingle();
  if (!customer) {
    return <div><BackHeader name={pub.settings.name} title={t("account")} /><div className="px-4 pt-4"><div className="tile p-4">{user ? <CustomerSetupForm /> : <AuthForms />}</div></div></div>;
  }
  const { data: card } = await supabase.from("v3_buxur_loyalty_cards").select("id,public_code,stamp_balance").eq("customer_id", customer.id).maybeSingle();
  const { data: orders } = await supabase.from("v3_buxur_orders").select("id,public_code,status,total,created_at").eq("customer_id", customer.id).order("created_at", { ascending: false }).limit(50);
  const orderIds = (orders ?? []).map((order) => order.id);
  const { data: orderItems } = orderIds.length
    ? await supabase.from("v3_buxur_order_items").select("order_id,name_snapshot,variant_snapshot,quantity,line_total").in("order_id", orderIds)
    : { data: [] };
  const { data: rewards } = card
    ? await supabase.from("v3_buxur_rewards").select("id,title,description,status,expires_at,redemption_token").eq("card_id", card.id).order("id", { ascending: false })
    : { data: [] };
  const { data: history } = card
    ? await supabase.from("v3_buxur_stamp_transactions").select("id,stamps,purchase_amount,reason,created_at").eq("card_id", card.id).order("created_at", { ascending: false }).limit(20)
    : { data: [] };
  const required = pub.campaign?.stamps_required ?? 0;
  const balance = card?.stamp_balance ?? 0;
  const qr = card ? await QRCode.toDataURL(`buxur:card:${card.public_code}`, { margin: 1, width: 280, color: { dark: "#2b1d12", light: "#f9f0e4" } }) : "";
  const rewardQr = rewards?.find((item) => item.status === "redemption_pending" && item.redemption_token);
  const rewardImage = rewardQr?.redemption_token
    ? await QRCode.toDataURL(`buxur:reward:${rewardQr.redemption_token}`, { margin: 1, width: 280, color: { dark: "#2b1d12", light: "#f9f0e4" } })
    : "";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:px-8">
      <BackHeader name={pub.settings.name} title={customer.name} />
      <div className="space-y-4 px-4 pt-4">
      <form action={signOut}><button className="text-sm text-muted" type="submit">{t("logout")}</button></form>
      {card ? (
        <section className="tile overflow-hidden">
          <div className="bg-brand px-5 py-4 text-bg">
            <p className="text-xs tracking-[0.18em]">{pub.settings.name}</p>
            <p className="mt-1 text-lg">{customer.name}</p>
          </div>
          <div className="p-5">
          <p className="text-xs tracking-[0.16em] text-muted">{pub.settings.name}</p>
          <p className="mt-2 text-sm">{t("code")}: {card.public_code.slice(0, 8)}</p>
          <img src={qr} alt={t("card_title")} className="mx-auto mt-4 w-52" />
          <p className="mt-2 text-center text-xs text-muted">{t("invite")}</p>
          {required > 0 ? (
            <>
              <div className="mt-4 flex flex-wrap gap-2" aria-label={t("stamps")}>
                {Array.from({ length: required }, (_, index) => (
                  <span key={index} className={index < Math.min(balance, required) ? "stamp on" : "stamp"}>{index < balance ? "✓" : index + 1}</span>
                ))}
              </div>
              <p className="mt-3 text-sm">{t("stamps")}: {balance} / {required}</p>
              <p className="text-sm">{t("remaining")}: {Math.max(required - balance, 0)}</p>
              <p className="text-sm">{t("reward")}: {pub.campaign?.reward_title}</p>
            </>
          ) : <p className="mt-3 text-sm">{t("campaign_none")} {t("stamps")}: {balance}</p>}
          </div>
        </section>
      ) : null}
      <ProfileForm name={customer.name} phone={customer.phone} />
      <section>
        <h2 className="font-serif text-2xl">Sifariş tarixçəsi</h2>
        {orders?.length ? <ul className="mt-3 grid gap-3">{orders.map((order) => <li key={order.id} className="tile p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-medium">#{order.public_code}</p><p className="text-sm text-muted">{new Date(order.created_at).toLocaleString("az-AZ", { timeZone: "Asia/Baku", dateStyle: "medium", timeStyle: "short" })}</p></div><ul className="mt-2 space-y-1 text-sm text-muted">{(orderItems ?? []).filter((item) => item.order_id === order.id).map((item, index) => <li key={`${order.id}-${index}`}>{item.quantity} × {item.name_snapshot}{item.variant_snapshot ? ` · ${item.variant_snapshot}` : ""} · {Number(item.line_total).toFixed(2)} AZN</li>)}</ul><div className="mt-3 flex justify-between border-t border-line pt-2 text-sm"><span>{orderStatus(order.status)}</span><strong>{Number(order.total).toFixed(2)} AZN</strong></div></li>)}</ul> : <p className="mt-3 rounded-xl bg-[#f1e9dc] p-4 text-sm text-muted">Hələ hesabınızla əlaqəli sifariş yoxdur.</p>}
      </section>
      <section>
        <h2 className="text-xl">{t("reward")}</h2>
        <ul className="mt-3 grid gap-3">
          {(rewards ?? []).map((reward) => (
            <li key={reward.id} className="tile p-3">
              <p className="font-medium">{reward.title}</p>
              {reward.description ? <p className="text-sm text-muted">{reward.description}</p> : null}
              <p className="text-sm">{reward.status}</p>
              {reward.status === "unlocked" ? <RedeemButton rewardId={reward.id} /> : null}
            </li>
          ))}
        </ul>
        {rewardImage ? <img src={rewardImage} alt={t("redeem")} className="mt-4 w-52" /> : null}
      </section>
      <section>
        <h2 className="text-xl">{t("history")}</h2>
        <ul className="mt-3 text-sm">
          {(history ?? []).map((row) => (
            <li key={row.id} className="flex justify-between gap-3 border-b border-line py-2">
              <span>{new Date(row.created_at).toLocaleString("az-AZ")} · {row.reason}</span>
              <span>{row.stamps > 0 ? `+${row.stamps}` : row.stamps}</span>
            </li>
          ))}
        </ul>
      </section>
      </div>
    </div>
  );
}
