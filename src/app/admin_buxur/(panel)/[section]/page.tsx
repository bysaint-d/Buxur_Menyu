import { notFound, redirect } from "next/navigation";
import { StampScanner } from "@/components/admin/scanner";
import {
  BrandUpload, CampaignEditor, GalleryEditor, MenuEditor, OrderBoard, RemoveGalleryButton, StampManagement,
  ReservationBoard, ReservationSettingsForm, ReverseForm, SettingsEditor, StaffEditor, TranslationEditor,
} from "@/components/admin/editors";
import reviewImages from "@/data/menu-images.json";
import { assetUrl } from "@/lib/env";
import { myStaff } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

const staffSections = new Set(["stamp", "sifarisler", "rezervasiyalar"]);
const ownerSections = new Set(["personal"]);

export default async function AdminSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const staff = await myStaff();
  if (!staff) redirect("/admin_buxur/login");
  const rank = { staff: 1, manager: 2, owner: 3 } as const;
  const role = staff.role as keyof typeof rank;
  const need = ownerSections.has(section) ? "owner" : staffSections.has(section) ? "staff" : "manager";
  if (rank[role] < rank[need]) return <p>Bu bölmə üçün icazəniz yoxdur.</p>;
  const supabase = await createClient();
  if (!supabase) return <p>Supabase qoşulmayıb.</p>;

  if (section === "stamp") {
    const { data } = await supabase.from("v3_buxur_categories").select("id,name_az").order("sort");
    return <div><h1 className="mb-4 text-2xl">Ştamp skaneri</h1><StampScanner categories={(data ?? []).map((item) => ({ id: item.id, name: item.name_az }))} /></div>;
  }

  if (section === "stamp-management") {
    const [cardsResult, txResult, rewardResult] = await Promise.all([
      supabase.from("v3_buxur_loyalty_cards").select("id,public_code,stamp_balance,v3_buxur_customers(name,phone)").order("id", { ascending: false }),
      supabase.from("v3_buxur_stamp_transactions").select("id,card_id,stamps,reason,created_at").order("created_at", { ascending: false }).limit(300),
      supabase.from("v3_buxur_rewards").select("id,card_id,title,status,expires_at").order("id", { ascending: false }).limit(300),
    ]);
    const error = cardsResult.error || txResult.error || rewardResult.error;
    if (error) return <p role="alert">{error.message}</p>;
    const cards = (cardsResult.data ?? []).map((row) => {
      const customer = row.v3_buxur_customers as { name: string; phone: string } | { name: string; phone: string }[] | null;
      const value = Array.isArray(customer) ? customer[0] : customer;
      return { id: row.id, code: row.public_code, balance: row.stamp_balance, name: value?.name ?? "Müştəri", phone: value?.phone ?? "" };
    });
    return <div className="grid gap-4"><header><h1 className="text-2xl">Stamp Management</h1><p className="mt-1 text-sm text-muted">{cards.length} loyallıq kartı · manual düzəlişlər audit olunur.</p></header><StampManagement cards={cards} transactions={txResult.data ?? []} rewards={rewardResult.data ?? []} /></div>;
  }

  if (section === "menu") {
    const { data, error } = await supabase.from("v3_buxur_categories").select("id,name_az,name_en,name_ru,is_published,sort,v3_buxur_products(id,slug,name_az,name_en,name_ru,description_az,description_en,description_ru,price,is_available,image_status,image_path,image_focus,sort,v3_buxur_product_variants(id,name_az,name_en,name_ru,price,is_available,sort))").order("sort");
    if (error) return <p role="alert">{error.message}</p>;
    const categories = (data ?? []).map((category) => ({
      ...category,
      products: [...(category.v3_buxur_products ?? [])].sort((a, b) => a.sort - b.sort).map((product) => ({
        ...product,
        price: product.price == null ? null : Number(product.price),
        imageUrl: assetUrl(product.image_path) || `/menu/${product.slug}.jpg`,
        variants: [...(product.v3_buxur_product_variants ?? [])].sort((a, b) => a.sort - b.sort).map((variant) => ({ ...variant, price: Number(variant.price) })),
      })),
    }));
    return <div><h1 className="mb-4 text-2xl">Menyu</h1><MenuEditor categories={categories} /></div>;
  }

  if (section === "sekiller") {
    const { data } = await supabase.from("v3_buxur_products").select("id,slug,name_az,image_status,image_path,v3_buxur_categories(name_az)").order("name_az");
    const { data: gallery } = await supabase.from("v3_buxur_gallery").select("id,path,alt").order("sort");
    const rows = data ?? [];
    const ready = rows.filter((item) => item.image_status === "ready").length;
    const pending = rows.filter((item) => item.image_status === "pending").length;
    const missing = rows.filter((item) => item.image_status === "missing");
    return (
      <div className="grid gap-4">
        <h1 className="text-2xl">Şəkillər</h1>
        <p className="text-sm">{rows.length} məhsul. Təsdiqli şəkil: {ready}. Təsdiq gözləyir: {pending}. Öz şəkli yoxdur: {missing.length}. Öz şəkli olmayanlar saytda müvəqqəti şəkillə görünür və burada qeyd olunur.</p>
        <BrandUpload kind="logo" />
        <BrandUpload kind="cover" />
        <GalleryEditor />
        <ul className="grid gap-2">{(gallery ?? []).map((item) => <li key={item.id} className="flex items-center gap-3 text-sm">{assetUrl(item.path) ? <img src={assetUrl(item.path) ?? ""} alt={item.alt} className="h-16 w-16 object-cover" /> : null}{item.alt}<RemoveGalleryButton id={item.id} /></li>)}</ul>
        <ul className="grid gap-2 text-sm">
          {missing.map((item) => (
            <li key={item.id} className="flex items-center gap-3 border-b border-line py-2">
              {(reviewImages as Record<string, string>)[item.slug] ? <img src={`/menu/${item.slug}.jpg`} alt="" className="h-14 w-20 object-cover" /> : null}
              <span>{item.name_az} · {(reviewImages as Record<string, string>)[item.slug] ? "müvəqqəti şəkil, təsdiq gözləyir" : "şəkil yoxdur"}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (section === "sifarisler") {
    const { data, error } = await supabase.from("v3_buxur_orders").select("id,public_code,customer_name,phone,order_type,table_number,notes,status,total,created_at,v3_buxur_order_items(name_snapshot,variant_snapshot,quantity,line_total)").order("created_at", { ascending: false }).limit(100);
    if (error) return <p role="alert">{error.message}</p>;
    const orders = (data ?? []).map((order) => ({ ...order, total: Number(order.total), items: order.v3_buxur_order_items ?? [] }));
    return <div><h1 className="mb-4 text-2xl">Sifarişlər</h1><OrderBoard orders={orders} /></div>;
  }

  if (section === "rezervasiyalar") {
    const [list, dates, slots, settings] = await Promise.all([
      supabase.from("v3_buxur_reservations").select("id,public_code,reserved_on,slot_time,guests,customer_name,phone,note,status").order("reserved_on", { ascending: false }).limit(100),
      supabase.from("v3_buxur_blocked_dates").select("id,blocked_on,reason").order("blocked_on"),
      supabase.from("v3_buxur_blocked_slots").select("id,blocked_on,slot_time,reason").order("blocked_on"),
      supabase.from("v3_buxur_reservation_settings").select("*").eq("id", 1).maybeSingle(),
    ]);
    const error = list.error || dates.error || slots.error || settings.error;
    if (error || !settings.data) return <p role="alert">{error?.message ?? "Ayar tapılmadı."}</p>;
    return (
      <div className="grid gap-6">
        <h1 className="text-2xl">Rezervasiyalar</h1>
        <ReservationSettingsForm value={settings.data} />
        <ReservationBoard rows={list.data ?? []} blockedDates={dates.data ?? []} blockedSlots={slots.data ?? []} />
      </div>
    );
  }

  if (section === "musteriler") {
    const { data, error } = await supabase.from("v3_buxur_customers").select("id,name,phone,email,created_at").order("created_at", { ascending: false });
    if (error) return <p role="alert">{error.message}</p>;
    return <div><h1 className="mb-4 text-2xl">Müştərilər</h1><ul className="text-sm">{(data ?? []).map((row) => <li key={row.id} className="border-b border-line py-2">{row.name} · {row.phone} · {row.email ?? ""}</li>)}{(data ?? []).length === 0 ? <li>Müştəri yoxdur.</li> : null}</ul></div>;
  }

  if (section === "kartlar") {
    const { data, error } = await supabase.from("v3_buxur_loyalty_cards").select("id,public_code,stamp_balance,v3_buxur_customers(name)").order("id", { ascending: false });
    if (error) return <p role="alert">{error.message}</p>;
    return <div><h1 className="mb-4 text-2xl">Ştamp kartları</h1><ul className="text-sm">{(data ?? []).map((row) => {
      const customer = row.v3_buxur_customers as { name?: string } | { name?: string }[] | null;
      const name = Array.isArray(customer) ? customer[0]?.name : customer?.name;
      return <li key={row.id} className="border-b border-line py-2">{name} · {row.stamp_balance} · {row.public_code}</li>;
    })}</ul></div>;
  }

  if (section === "mukafatlar") {
    const { data, error } = await supabase.from("v3_buxur_rewards").select("id,title,status,unlocked_at,redeemed_at").order("id", { ascending: false }).limit(100);
    if (error) return <p role="alert">{error.message}</p>;
    return <div><h1 className="mb-4 text-2xl">Mükafatlar</h1><ul className="text-sm">{(data ?? []).map((row) => <li key={row.id} className="border-b border-line py-2">{row.title} · {row.status}</li>)}{(data ?? []).length === 0 ? <li>Mükafat yoxdur.</li> : null}</ul></div>;
  }

  if (section === "kampaniyalar") {
    const { data, error } = await supabase.from("v3_buxur_loyalty_campaigns").select("*").order("id");
    if (error) return <p role="alert">{error.message}</p>;
    const stamps = await supabase.from("v3_buxur_stamp_transactions").select("id,stamps,purchase_amount,reason,created_at,card_id").order("created_at", { ascending: false }).limit(30);
    return (
      <div className="grid gap-6">
        <h1 className="text-2xl">Kampaniyalar</h1>
        <CampaignEditor campaigns={(data ?? []).map((campaign) => ({ ...campaign, reward_image_url: assetUrl(campaign.reward_image_path) }))} />
        <h2 className="text-lg">Son ştamplar</h2>
        <ul className="text-sm">{(stamps.data ?? []).map((row) => <li key={row.id} className="border-b border-line py-2">{row.stamps} · {row.reason} · {new Date(row.created_at).toLocaleString("az-AZ")}{staff.role !== "staff" ? <ReverseForm id={row.id} /> : null}</li>)}</ul>
      </div>
    );
  }

  if (section === "personal") {
    const { data, error } = await supabase.from("v3_buxur_staff").select("id,name,role,is_active").order("id");
    if (error) return <p role="alert">{error.message}</p>;
    return <div><h1 className="mb-4 text-2xl">Personal</h1><StaffEditor staff={(data ?? []) as { id: number; name: string; role: "owner" | "manager" | "staff"; is_active: boolean }[]} /></div>;
  }

  if (section === "sayt" || section === "ayarlar") {
    const [settings, products] = await Promise.all([
      supabase.from("v3_buxur_restaurant_settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("v3_buxur_products").select("slug,name_az").order("name_az"),
    ]);
    if (settings.error || !settings.data) return <p role="alert">{settings.error?.message ?? "Ayar yoxdur."}</p>;
    return (
      <div>
        <h1 className="mb-4 text-2xl">{section === "sayt" ? "Sayt" : "Ayarlar"}</h1>
        <SettingsEditor settings={settings.data} products={(products.data ?? []).map((item) => ({ slug: item.slug, name: item.name_az }))} />
      </div>
    );
  }

  if (section === "tercume") {
    const { data, error } = await supabase.from("v3_buxur_translations").select("key,az,en,ru").eq("namespace", "ui");
    if (error) return <p role="alert">{error.message}</p>;
    const saved: Record<string, { az: string | null; en: string | null; ru: string | null }> = {};
    for (const row of data ?? []) saved[row.key] = row;
    return <div><h1 className="mb-4 text-2xl">Tərcümə</h1><TranslationEditor saved={saved} /></div>;
  }

  if (section === "audit") {
    const { data, error } = await supabase.from("v3_buxur_audit_logs").select("id,action,entity,entity_id,created_at,detail").order("created_at", { ascending: false }).limit(80);
    if (error) return <p role="alert">{error.message}</p>;
    return <div><h1 className="mb-4 text-2xl">Jurnal</h1><ul className="text-sm">{(data ?? []).map((row) => <li key={row.id} className="border-b border-line py-2">{new Date(row.created_at).toLocaleString("az-AZ")} · {row.action} · {row.entity} {row.entity_id ?? ""}</li>)}{(data ?? []).length === 0 ? <li>Jurnal boşdur.</li> : null}</ul></div>;
  }

  notFound();
}
