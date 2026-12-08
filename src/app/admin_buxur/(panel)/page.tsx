import Link from "next/link";
import { myStaff } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Panel", robots: { index: false, follow: false } };

export default async function DashboardPage() {
  const staff = await myStaff();
  const supabase = await createClient();
  if (!staff || !supabase) return <p>Panel açılmadı.</p>;
  const [{ data, error }, photos] = await Promise.all([
    supabase.rpc("v3_buxur_dashboard_stats"),
    supabase.from("v3_buxur_products").select("id,image_status"),
  ]);
  if (error || !data) return <p role="alert">{error?.message ?? "Statistika gəlmədi."}</p>;
  const stats = data as {
    orders_today: number;
    orders_pending: number;
    reservations_today: number;
    reservations_pending: number;
    loyalty_customers: number;
    stamps_awarded: number;
    rewards_redeemed: number;
    recent: { action: string; entity: string; entity_id: string | null; created_at: string }[];
  };
  const cards = [
    ["Bugünkü sifariş", stats.orders_today],
    ["Gözləyən sifariş", stats.orders_pending],
    ["Bugünkü rezervasiya", stats.reservations_today],
    ["Gözləyən rezervasiya", stats.reservations_pending],
    ["Ştamp kartı", stats.loyalty_customers],
    ["Verilən ştamp", stats.stamps_awarded],
    ["İstifadə olunan mükafat", stats.rewards_redeemed],
  ];
  const photoRows = photos.data ?? [];
  const needsPhoto = photoRows.filter((item) => item.image_status !== "ready").length;
  return (
    <div>
      <h1 className="text-2xl">Panel</h1>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link className="btn" href="/admin_buxur/rezervasiyalar">Rezervasiyalar</Link>
        <Link className="btn" href="/admin_buxur/menu">Menyu</Link>
        <Link className="btn" href="/admin_buxur/sekiller">Şəkillər{needsPhoto ? ` · ${needsPhoto}` : ""}</Link>
        <Link className="btn" href="/admin_buxur/kampaniyalar">Ştamp</Link>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={String(label)} className="card p-3"><p className="text-xs text-muted">{label}</p><p className="text-2xl">{String(value)}</p></div>
        ))}
      </div>
      <h2 className="mt-6 text-lg">Son əməliyyat</h2>
      {staff.role === "staff" ? <p className="text-sm text-muted">Jurnal yalnız idarəçilər üçündür.</p> : (
        <ul className="mt-2 text-sm">
          {(stats.recent ?? []).map((row, index) => (
            <li key={`${row.created_at}-${index}`} className="border-b border-line py-2">{row.action} · {row.entity} · {new Date(row.created_at).toLocaleString("az-AZ")}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
