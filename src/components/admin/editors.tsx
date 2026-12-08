"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addCategory, addProduct, addVariant, adjustStamps, blockDate, blockSlot, createStaffAccount, deleteCategory,
  deleteProduct, moveProduct, placeCategory, placeProduct, removeGallery, restoreDefaultSettings, saveCampaign, saveCategory,
  saveProduct, saveReservationSettings, saveSettings, saveTranslation, setImageFocus, setImageStatus, setOrderStatus,
  setProductsAvailable, setReservationStatus, setStaffActive, unblockDate, unblockSlot, uploadImage, uploadCampaignReward, reverseStamp,
} from "@/lib/actions/manage";
import { translationRows } from "@/lib/i18n";
import { defaultColors } from "@/lib/defaults";

function Note({ text }: { text: string | null }) {
  if (!text) return null;
  return <p className="text-sm text-brand" role="status">{text}</p>;
}

export function MenuEditor({ categories }: { categories: {
  id: number; name_az: string; name_en: string | null; name_ru: string | null; is_published: boolean;
  products: {
    id: number; slug: string; name_az: string; name_en: string | null; name_ru: string | null;
    description_az: string; description_en: string | null; description_ru: string | null;
    price: number | null; is_available: boolean; image_status: string; image_path: string | null;
    image_focus: string | null; imageUrl: string;
    variants: { id: number; name_az: string; name_en: string | null; name_ru: string | null; price: number; is_available: boolean }[];
  }[];
}[] }) {
  const [query, setQuery] = useState("");
  const [availability, setAvailability] = useState("all");
  const [view, setView] = useState<"cards" | "list">("cards");
  const [picked, setPicked] = useState<number[]>([]);
  const [dragId, setDragId] = useState<number | null>(null);
  const [categoryDrag, setCategoryDrag] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [name, setName] = useState("");
  const shown = useMemo(() => categories.map((category) => ({
    ...category,
    products: category.products.filter((product) => {
      const matches = product.name_az.toLocaleLowerCase("az").includes(query.trim().toLocaleLowerCase("az"));
      const open = availability === "all" || (availability === "open" ? product.is_available : availability === "closed" ? !product.is_available : product.image_status !== "ready");
      return matches && open;
    }),
  })).filter((category) => query.trim() === "" && availability === "all" || category.products.length > 0 || category.name_az.toLocaleLowerCase("az").includes(query.trim().toLocaleLowerCase("az"))), [categories, query, availability]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <input className="field min-w-40 flex-1" placeholder="Məhsul axtar" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select className="field w-auto" value={availability} onChange={(event) => setAvailability(event.target.value)}>
          <option value="all">Hamısı</option>
          <option value="open">Aktiv</option>
          <option value="closed">Bağlı</option>
          <option value="photo">Şəkli təsdiqlənməyənlər</option>
        </select>
        <button className="btn" type="button" onClick={() => setView((current) => current === "cards" ? "list" : "cards")}>{view === "cards" ? "Siyahı" : "Kart"}</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn" type="button" onClick={async () => setMessage((await setProductsAvailable({ ids: picked, available: true })).ok ? "Seçilənlər aktiv oldu." : "Olmadı")}>Seçilənləri aç</button>
        <button className="btn" type="button" onClick={async () => setMessage((await setProductsAvailable({ ids: picked, available: false })).ok ? "Seçilənlər bağlandı." : "Olmadı")}>Seçilənləri bağla</button>
      </div>
      <Note text={message} />
      <form className="flex gap-2" onSubmit={async (event) => {
        event.preventDefault();
        const result = await addCategory(name);
        setMessage(result.ok ? "Kateqoriya əlavə olundu." : result.error);
        if (result.ok) setName("");
      }}>
        <input className="field" value={name} onChange={(event) => setName(event.target.value)} placeholder="Yeni kateqoriya" />
        <button className="btn btn-brand" type="submit">Əlavə et</button>
      </form>
      {shown.map((category) => (
        <section
          key={category.id}
          className="card p-3"
          draggable
          onDragStart={() => setCategoryDrag(category.id)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => { if (categoryDrag && categoryDrag !== category.id) void placeCategory({ id: categoryDrag, beforeId: category.id }).then((result) => setMessage(result.ok ? "Kateqoriya sırası dəyişdi." : result.error)); }}
        >
          <form className="grid gap-2 md:grid-cols-[1fr_auto_auto]" onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await saveCategory({
              id: category.id,
              name_az: String(form.get("name_az")),
              name_en: String(form.get("name_en") ?? ""),
              name_ru: String(form.get("name_ru") ?? ""),
              is_published: form.get("published") === "on",
            });
            setMessage(result.ok ? "Kateqoriya saxlanıldı." : result.error);
          }}>
            <input className="field" name="name_az" defaultValue={category.name_az} />
            <label className="flex items-center gap-2 text-sm"><input name="published" type="checkbox" defaultChecked={category.is_published} />Saytda</label>
            <button className="btn" type="submit">Saxla</button>
            <input className="field" name="name_en" placeholder="EN" defaultValue={category.name_en ?? ""} />
            <input className="field" name="name_ru" placeholder="RU" defaultValue={category.name_ru ?? ""} />
            <button className="btn" type="button" onClick={async () => { if (!window.confirm("Kateqoriya silinsin? İçində məhsul varsa silinməyəcək.")) return; const result = await deleteCategory(category.id); setMessage(result.ok ? "Silindi." : result.error); }}>Sil</button>
          </form>
          <ul className={`mt-3 grid gap-3 ${view === "cards" ? "sm:grid-cols-2" : ""}`}>
            {category.products.map((product) => (
              <li
                key={product.id}
                className="rounded-xl border border-line p-3"
                draggable
                onDragStart={() => setDragId(product.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => { if (dragId && dragId !== product.id) void placeProduct({ id: dragId, beforeId: product.id }).then((result) => setMessage(result.ok ? "Sıra dəyişdi." : result.error)); }}
              >
                <form className="grid gap-2" onSubmit={async (event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const result = await saveProduct({
                    id: product.id,
                    name_az: String(form.get("name_az")),
                    name_en: String(form.get("name_en") ?? ""),
                    name_ru: String(form.get("name_ru") ?? ""),
                    description_az: String(form.get("description_az") ?? ""),
                    description_en: String(form.get("description_en") ?? ""),
                    description_ru: String(form.get("description_ru") ?? ""),
                    price: String(form.get("price")) === "" ? null : Number(form.get("price")),
                    is_available: form.get("available") === "on",
                    variants: product.variants.map((variant) => ({
                      id: variant.id,
                      name_az: String(form.get(`vname-${variant.id}`)),
                      name_en: String(form.get(`vname-en-${variant.id}`) ?? ""),
                      name_ru: String(form.get(`vname-ru-${variant.id}`) ?? ""),
                      price: Number(form.get(`vprice-${variant.id}`)),
                      is_available: form.get(`vok-${variant.id}`) === "on",
                    })),
                  });
                  setMessage(result.ok ? "Məhsul saxlanıldı." : result.error);
                }}>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={picked.includes(product.id)} onChange={(event) => setPicked((current) => event.target.checked ? [...current, product.id] : current.filter((id) => id !== product.id))} />Seç</label>
                  {view === "cards" ? <img src={product.imageUrl} alt="" className="aspect-[16/10] w-full object-cover" style={{ objectPosition: product.image_focus || "50% 50%" }} /> : null}
                  <div className="flex flex-wrap gap-2">
                    <input className="field min-w-40 flex-1" name="name_az" defaultValue={product.name_az} />
                    <input className="field w-28" name="price" type="number" step="0.01" defaultValue={product.price ?? ""} placeholder="Qiymət" />
                    <label className="flex items-center gap-2 text-sm"><input name="available" type="checkbox" defaultChecked={product.is_available} />Aktiv</label>
                  </div>
                  <input className="field" name="name_en" placeholder="Ad EN" defaultValue={product.name_en ?? ""} />
                  <input className="field" name="name_ru" placeholder="Ad RU" defaultValue={product.name_ru ?? ""} />
                  <textarea className="field py-2" name="description_az" placeholder="Təsvir" defaultValue={product.description_az} />
                  <input className="field" name="description_en" placeholder="Təsvir EN" defaultValue={product.description_en ?? ""} />
                  <input className="field" name="description_ru" placeholder="Təsvir RU" defaultValue={product.description_ru ?? ""} />
                  {product.variants.map((variant) => (
                    <div key={variant.id} className="flex gap-2">
                      <input className="field" name={`vname-${variant.id}`} defaultValue={variant.name_az} />
                      <input className="field" name={`vname-en-${variant.id}`} placeholder="EN" defaultValue={variant.name_en ?? ""} />
                      <input className="field" name={`vname-ru-${variant.id}`} placeholder="RU" defaultValue={variant.name_ru ?? ""} />
                      <input className="field w-28" name={`vprice-${variant.id}`} type="number" step="0.01" defaultValue={variant.price} />
                      <label className="flex items-center gap-2 text-sm"><input name={`vok-${variant.id}`} type="checkbox" defaultChecked={variant.is_available} />Aktiv</label>
                    </div>
                  ))}
                  <p className="text-xs text-muted">{product.image_status === "ready" ? "Şəkil saytdadır" : product.image_status === "pending" ? "Şəkil təsdiq gözləyir" : "Öz şəkli yoxdur, müvəqqəti şəkil göstərilir"}</p>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn btn-brand" type="submit">Saxla</button>
                    <button className="btn" type="button" onClick={() => void moveProduct({ id: product.id, direction: "up" })}>Yuxarı</button>
                    <button className="btn" type="button" onClick={() => void moveProduct({ id: product.id, direction: "down" })}>Aşağı</button>
                    {product.image_path ? <button className="btn" type="button" onClick={async () => setMessage((await setImageStatus({ id: product.id, status: "ready" })).ok ? "Şəkil təsdiqləndi." : "Olmadı")}>Şəkli təsdiqlə</button> : null}
                    <button className="btn" type="button" onClick={async () => { if (!window.confirm("Şəkil silinsin?")) return; setMessage((await setImageStatus({ id: product.id, status: "missing" })).ok ? "Şəkil silindi." : "Olmadı"); }}>Şəkli sil</button>
                    <button className="btn" type="button" onClick={async () => { if (!window.confirm("Məhsul silinsin?")) return; const result = await deleteProduct(product.id); setMessage(result.ok ? "Məhsul silindi." : result.error); }}>Məhsulu sil</button>
                  </div>
                </form>
                <ProductPhoto product={product} onDone={setMessage} />
              </li>
            ))}
          </ul>
          <form className="mt-3 flex gap-2" onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await addProduct({ categoryId: category.id, name: String(form.get("name")), price: Number(form.get("price")) });
            setMessage(result.ok ? "Məhsul əlavə olundu." : result.error);
          }}>
            <input className="field" name="name" placeholder="Yeni məhsul" required />
            <input className="field w-28" name="price" type="number" step="0.01" required />
            <button className="btn" type="submit">Əlavə et</button>
          </form>
          <VariantAdd products={category.products.map((item) => ({ id: item.id, name: item.name_az }))} onDone={setMessage} />
        </section>
      ))}
    </div>
  );
}

function ProductPhoto({ product, onDone }: { product: { id: number; imageUrl: string; image_focus: string | null; image_path: string | null }; onDone: (text: string) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [focus, setFocus] = useState(product.image_focus || "50% 50%");
  return (
    <form className="mt-2 grid gap-2" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      form.set("productId", String(product.id));
      form.set("kind", "product");
      const result = await uploadImage(form);
      onDone(result.ok ? "Şəkil yükləndi. Saytda dəyişməsi üçün təsdiqləyin." : result.error);
    }}>
      <img src={preview || product.imageUrl} alt="" className="aspect-[16/10] w-full max-w-xs cursor-crosshair object-cover" style={{ objectPosition: focus }} onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const next = `${Math.round(((event.clientX - rect.left) / rect.width) * 100)}% ${Math.round(((event.clientY - rect.top) / rect.height) * 100)}%`;
        setFocus(next);
        void setImageFocus({ id: product.id, focus: next }).then((result) => onDone(result.ok ? "Fokus saxlanıldı." : result.error));
      }} />
      <p className="text-xs text-muted">Şəklin üstünə basaraq fokus nöqtəsini seçin.</p>
      <input className="text-sm" name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required onChange={(event) => {
        const file = event.target.files?.[0];
        if (!file) { setPreview(null); return; }
        const reader = new FileReader();
        reader.onload = () => setPreview(String(reader.result));
        reader.readAsDataURL(file);
      }} />
      <button className="btn" type="submit">Şəkil yüklə</button>
    </form>
  );
}

function VariantAdd({ products, onDone }: { products: { id: number; name: string }[]; onDone: (text: string) => void }) {
  return (
    <form className="mt-2 flex flex-wrap gap-2" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const result = await addVariant({ productId: Number(form.get("product")), name: String(form.get("name")), price: Number(form.get("price")) });
      onDone(result.ok ? "Variant əlavə olundu." : result.error);
    }}>
      <select className="field" name="product">{products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <input className="field" name="name" placeholder="Variant" required />
      <input className="field w-28" name="price" type="number" step="0.01" required />
      <button className="btn" type="submit">Variant</button>
    </form>
  );
}

const orderStatuses = ["pending", "accepted", "preparing", "ready", "completed", "rejected", "cancelled"];
const reservationStatuses = ["pending", "confirmed", "rejected", "cancelled", "arrived", "completed", "no_show"];

export function OrderBoard({ orders }: { orders: { id: number; public_code: string; customer_name: string; phone: string; order_type: string; table_number: string | null; notes: string | null; status: string; total: number; created_at: string; items: { name_snapshot: string; variant_snapshot: string | null; quantity: number; line_total: number }[] }[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => { const timer = window.setInterval(() => router.refresh(), 15000); return () => window.clearInterval(timer); }, [router]);
  const rows = orders.filter((order) => {
    const text = `${order.public_code} ${order.customer_name} ${order.phone}`.toLocaleLowerCase("az");
    const matches = text.includes(query.trim().toLocaleLowerCase("az"));
    const sameDay = !date || order.created_at.slice(0, 10) === date;
    return matches && sameDay;
  });
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2"><input className="field min-w-36 flex-1" placeholder="Axtar" value={query} onChange={(event) => setQuery(event.target.value)} /><input className="field w-auto" type="date" value={date} onChange={(event) => setDate(event.target.value)} /><button className="btn" type="button" onClick={() => router.refresh()}>Yenilə</button><span className="self-center text-xs text-muted">Avtomatik yenilənir · 15 san.</span></div>
      <Note text={message} />
      {rows.map((order) => (
        <article key={order.id} className="card p-3 text-sm">
          <p className="font-medium">{order.public_code} · {order.customer_name} · {order.phone}</p>
          <p>{order.order_type} {order.table_number ?? ""} · {order.total} AZN · {new Date(order.created_at).toLocaleString("az-AZ")}</p>
          {order.notes ? <p>{order.notes}</p> : null}
          <ul>{order.items.map((item, index) => <li key={index}>{item.quantity} × {item.name_snapshot}{item.variant_snapshot ? ` (${item.variant_snapshot})` : ""} · {item.line_total}</li>)}</ul>
          <form className="mt-2 flex flex-wrap gap-2" onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await setOrderStatus({ id: order.id, status: String(form.get("status")), notes: String(form.get("notes") ?? "") });
            setMessage(result.ok ? "Status yeniləndi." : result.error);
          }}>
            <select className="field" name="status" defaultValue={order.status}>{orderStatuses.map((status) => <option key={status}>{status}</option>)}</select>
            <input className="field" name="notes" placeholder="Daxili qeyd" />
            <button className="btn btn-brand" type="submit">Yenilə</button>
          </form>
        </article>
      ))}
      {rows.length === 0 ? <p>Sifariş yoxdur.</p> : null}
    </div>
  );
}

export function ReservationBoard({
  rows, blockedDates, blockedSlots,
}: {
  rows: { id: number; public_code: string; reserved_on: string; slot_time: string; guests: number; customer_name: string; phone: string; note: string | null; status: string }[];
  blockedDates: { id: number; blocked_on: string; reason: string }[];
  blockedSlots: { id: number; blocked_on: string; slot_time: string; reason: string }[];
}) {
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("all");
  const [mode, setMode] = useState<"list" | "calendar">("list");
  const [message, setMessage] = useState<string | null>(null);
  const shown = rows.filter((row) => `${row.customer_name} ${row.phone} ${row.public_code}`.toLocaleLowerCase("az").includes(query.trim().toLocaleLowerCase("az")) && (!date || row.reserved_on === date) && (status === "all" || row.status === status));
  const dates = [...new Set(rows.map((row) => row.reserved_on))].sort();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <input className="field min-w-40 flex-1" placeholder="Müştəri" value={query} onChange={(event) => setQuery(event.target.value)} />
        <input className="field w-auto" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        <select className="field w-auto" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">Bütün statuslar</option>
          {reservationStatuses.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <button className="btn" type="button" onClick={() => setMode((current) => current === "list" ? "calendar" : "list")}>{mode === "list" ? "Təqvim" : "Siyahı"}</button>
      </div>
      {mode === "calendar" ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {dates.length === 0 ? <p className="text-sm">Rezervasiya yoxdur.</p> : dates.map((day) => (
            <button key={day} className="card p-3 text-left text-sm" type="button" onClick={() => { setDate(day); setMode("list"); }}>
              <span className="block font-medium">{day}</span>
              <span>{rows.filter((row) => row.reserved_on === day).length} rezervasiya</span>
            </button>
          ))}
        </div>
      ) : null}
      <Note text={message} />
      {shown.map((row) => (
        <article key={row.id} className="card p-3 text-sm">
          <p className="font-medium">{row.reserved_on} {String(row.slot_time).slice(0, 5)} · {row.customer_name} · {row.guests}</p>
          <p>{row.phone} · {row.public_code}</p>
          {row.note ? <p>{row.note}</p> : null}
          <form className="mt-2 flex gap-2" onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await setReservationStatus({ id: row.id, status: String(form.get("status")), notes: String(form.get("notes") ?? "") });
            setMessage(result.ok ? "Status yeniləndi." : result.error);
          }}>
            <select className="field" name="status" defaultValue={row.status}>{reservationStatuses.map((status) => <option key={status}>{status}</option>)}</select>
            <input className="field" name="notes" placeholder="Daxili qeyd" />
            <button className="btn btn-brand" type="submit">Yenilə</button>
          </form>
        </article>
      ))}
      <form className="card grid gap-2 p-3" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await blockDate({ date: String(form.get("date")), reason: String(form.get("reason") ?? "") });
        setMessage(result.ok ? "Tarix bağlandı." : result.error);
      }}>
        <h2 className="font-medium">Tarixi bağla</h2>
        <input className="field" type="date" name="date" required />
        <input className="field" name="reason" placeholder="Səbəb" />
        <button className="btn" type="submit">Bağla</button>
      </form>
      <ul>{blockedDates.map((item) => <li key={item.id} className="flex justify-between py-1 text-sm">{item.blocked_on} {item.reason}<button className="btn" type="button" onClick={async () => setMessage((await unblockDate(item.id)).ok ? "Açıldı." : "Olmadı")}>Aç</button></li>)}</ul>
      <form className="card grid gap-2 p-3" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await blockSlot({ date: String(form.get("date")), time: String(form.get("time")), reason: String(form.get("reason") ?? "") });
        setMessage(result.ok ? "Saat bağlandı." : result.error);
      }}>
        <h2 className="font-medium">Saatı bağla</h2>
        <input className="field" type="date" name="date" required />
        <input className="field" type="time" name="time" required />
        <input className="field" name="reason" placeholder="Səbəb" />
        <button className="btn" type="submit">Bağla</button>
      </form>
      <ul>{blockedSlots.map((item) => <li key={item.id} className="flex justify-between py-1 text-sm">{item.blocked_on} {String(item.slot_time).slice(0, 5)}<button type="button" className="btn" onClick={async () => setMessage((await unblockSlot(item.id)).ok ? "Açıldı." : "Olmadı")}>Aç</button></li>)}</ul>
    </div>
  );
}

export function SettingsEditor({ settings, products }: { settings: Record<string, unknown>; products: { slug: string; name: string }[] }) {
  const homepage = (settings.homepage ?? {}) as { intro?: string; show_intro?: boolean; show_featured?: boolean; show_reservation?: boolean; show_loyalty?: boolean; show_gallery?: boolean; show_contact?: boolean; featured_slugs?: string[] };
  const colors = { ...defaultColors, ...(settings.colors as object) };
  const hours = (settings.hours as { dow: number; open: string; close: string; closed: boolean }[]) ?? [];
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form className="grid gap-3" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const nextHours = hours.map((row) => ({
        dow: row.dow,
        open: String(form.get(`open-${row.dow}`)),
        close: String(form.get(`close-${row.dow}`)),
        closed: form.get(`closed-${row.dow}`) === "on",
      }));
      const result = await saveSettings({
        name: form.get("name"),
        description: form.get("description"),
        address: form.get("address"),
        phone: form.get("phone"),
        instagram: form.get("instagram"),
        whatsapp: form.get("whatsapp"),
        map_url: form.get("map_url"),
        footer_text: form.get("footer_text"),
        typography: form.get("typography"),
        default_language: form.get("default_language"),
        hours_confirmed: form.get("hours_confirmed") === "on",
        orders_enabled: form.get("orders_enabled") === "on",
        reservations_enabled: form.get("reservations_enabled") === "on",
        colors: { bg: form.get("bg"), ink: form.get("ink"), brand: form.get("brand"), surface: form.get("surface"), muted: form.get("muted") },
        hours: nextHours,
        order_types: [{ id: "table", enabled: form.get("table_orders") === "on", label_az: "Masada", label_en: "At the table", label_ru: "За столом" }],
        homepage: {
          intro: String(form.get("intro") ?? ""),
          show_intro: form.get("show_intro") === "on",
          show_featured: form.get("show_featured") === "on",
          show_reservation: form.get("show_reservation") === "on",
          show_loyalty: form.get("show_loyalty") === "on",
          show_gallery: form.get("show_gallery") === "on",
          show_contact: form.get("show_contact") === "on",
          featured_slugs: form.getAll("featured").map(String),
        },
      });
      setMessage(result.ok ? "Saxlanıldı." : result.error);
    }}>
      <p className="text-sm text-muted">İş saatı 7/24-dür. Günlər fərqlidirsə, aşağıdan dəyişib təsdiqləyin.</p>
      {([
        ["name", "Restoran adı"],
        ["address", "Ünvan"],
        ["phone", "Telefon"],
        ["instagram", "Instagram"],
        ["whatsapp", "WhatsApp"],
        ["map_url", "Xəritə linki"],
        ["footer_text", "Alt yazı"],
      ] as const).map(([field, label]) => (
        <label key={field} className="text-sm">{label}<input className="field mt-1" name={field} defaultValue={String(settings[field] ?? "")} /></label>
      ))}
      <label className="text-sm">Təsvir<textarea className="field mt-1 py-2" name="description" defaultValue={String(settings.description ?? "")} /></label>
      <label className="text-sm">Giriş mətni<textarea className="field mt-1 py-2" name="intro" defaultValue={homepage.intro ?? ""} /></label>
      <div className="grid grid-cols-2 gap-2 text-sm">
        {(["show_intro", "show_featured", "show_reservation", "show_loyalty", "show_gallery", "show_contact"] as const).map((field) => (
          <label key={field}><input name={field} type="checkbox" defaultChecked={homepage[field] !== false} /> {field}</label>
        ))}
        <label><input name="hours_confirmed" type="checkbox" defaultChecked={Boolean(settings.hours_confirmed)} /> Saatları təsdiqlə</label>
        <label><input name="orders_enabled" type="checkbox" defaultChecked={settings.orders_enabled !== false} /> Sifariş açıq</label>
        <label><input name="reservations_enabled" type="checkbox" defaultChecked={settings.reservations_enabled !== false} /> Rezervasiya açıq</label>
        <label><input name="table_orders" type="checkbox" defaultChecked /> Masada sifariş</label>
      </div>
      <label className="text-sm">Yazı tipi
        <select className="field mt-1" name="typography" defaultValue={String(settings.typography ?? "inter")}>
          <option value="inter">Inter</option>
          <option value="serif">Serif başlıq</option>
        </select>
      </label>
      <label className="text-sm">Əsas dil
        <select className="field mt-1" name="default_language" defaultValue={String(settings.default_language ?? "az")}>
          <option value="az">Azərbaycan</option>
          <option value="en">English</option>
          <option value="ru">Русский</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        {(["bg", "ink", "brand", "surface", "muted"] as const).map((field) => (
          <label key={field} className="text-sm">{field}<input className="field mt-1" name={field} defaultValue={colors[field]} /></label>
        ))}
      </div>
      {hours.map((row) => (
        <div key={row.dow} className="flex gap-2">
          <input className="field" type="time" name={`open-${row.dow}`} defaultValue={row.open} />
          <input className="field" type="time" name={`close-${row.dow}`} defaultValue={row.close} />
          <label className="text-sm"><input type="checkbox" name={`closed-${row.dow}`} defaultChecked={row.closed} /> Bağlı</label>
        </div>
      ))}
      <fieldset>
        <legend className="text-sm">Seçilmiş məhsullar</legend>
        <div className="mt-2 max-h-48 overflow-auto">
          {products.map((product) => (
            <label key={product.slug} className="block text-sm"><input type="checkbox" name="featured" value={product.slug} defaultChecked={homepage.featured_slugs?.includes(product.slug)} /> {product.name}</label>
          ))}
        </div>
      </fieldset>
      <Note text={message} />
      <div className="flex gap-2">
        <button className="btn btn-brand" type="submit">Saxla</button>
        <button className="btn" type="button" onClick={async () => setMessage((await restoreDefaultSettings()).ok ? "İlkin məlumat yazıldı." : "Olmadı")}>İlkin məlumatı yaz</button>
        <a className="btn" href="/" target="_blank" rel="noreferrer">Önizləmə</a>
      </div>
    </form>
  );
}

export function ReservationSettingsForm({ value }: { value: { duration_minutes: number; max_guests: number; max_covers_per_slot: number; lead_time_minutes: number; cancellation_hours: number; slot_minutes: number; open_days: number[] } }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form className="grid gap-2" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const result = await saveReservationSettings({
        duration_minutes: Number(form.get("duration_minutes")),
        max_guests: Number(form.get("max_guests")),
        max_covers_per_slot: Number(form.get("max_covers_per_slot")),
        lead_time_minutes: Number(form.get("lead_time_minutes")),
        cancellation_hours: Number(form.get("cancellation_hours")),
        slot_minutes: Number(form.get("slot_minutes")),
        open_days: form.getAll("day").map(Number),
      });
      setMessage(result.ok ? "Saxlanıldı." : result.error);
    }}>
      {(["duration_minutes", "max_guests", "max_covers_per_slot", "lead_time_minutes", "cancellation_hours"] as const).map((field) => (
        <label key={field} className="text-sm">{field}<input className="field mt-1" type="number" name={field} defaultValue={value[field]} /></label>
      ))}
      <label className="text-sm">Slot
        <select className="field mt-1" name="slot_minutes" defaultValue={value.slot_minutes}>
          <option value={15}>15</option><option value={30}>30</option><option value={60}>60</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2 text-sm">{[0, 1, 2, 3, 4, 5, 6].map((day) => <label key={day}><input type="checkbox" name="day" value={day} defaultChecked={value.open_days.includes(day)} /> {day}</label>)}</div>
      <Note text={message} />
      <button className="btn btn-brand" type="submit">Saxla</button>
    </form>
  );
}

export function CampaignEditor({ campaigns }: { campaigns: Record<string, unknown>[] }) {
  const [message, setMessage] = useState<string | null>(null);
  const blank: Record<string, unknown> = { title: "", description: "", stamps_required: 10, min_purchase: 0, stamps_per_qualifying: 1, award_mode: "per_purchase", max_stamps_per_transaction: 1, reward_title: "", reward_description: "", reward_valid_days: 30, starts_on: "", ends_on: "", is_active: false, is_example: false, eligible_category_ids: [] };
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted">Nümunə kampaniya real qayda deyil. Onu aktiv etsəniz, başlığında Nümunə qalır.</p>
      <Note text={message} />
      {[...campaigns, blank].map((campaign, index) => (
        <form key={String(campaign.id ?? `new-${index}`)} className="card grid gap-2 p-3" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await saveCampaign({
            id: campaign.id ? Number(campaign.id) : undefined,
            title: form.get("title"),
            description: form.get("description"),
            stamps_required: form.get("stamps_required"),
            min_purchase: form.get("min_purchase"),
            stamps_per_qualifying: form.get("stamps_per_qualifying"),
            max_stamps_per_transaction: form.get("max_stamps_per_transaction"),
            award_mode: form.get("award_mode"),
            reward_title: form.get("reward_title"),
            reward_description: form.get("reward_description"),
            reward_valid_days: form.get("reward_valid_days"),
            starts_on: form.get("starts_on"),
            ends_on: form.get("ends_on"),
            is_active: form.get("is_active") === "on",
            is_example: Boolean(campaign.is_example),
            eligible_category_ids: String(form.get("categories") ?? "").split(",").map((item) => Number(item.trim())).filter((item) => item > 0),
          });
          if (!result.ok) { setMessage(result.error); return; }
          const image = form.get("reward_image");
          if (image instanceof File && image.size > 0) {
            const upload = new FormData(); upload.set("file", image); upload.set("campaignId", String(result.id));
            const uploaded = await uploadCampaignReward(upload);
            setMessage(uploaded.ok ? "Kampaniya və mükafat şəkli saxlanıldı." : `Kampaniya saxlanıldı. Şəkil yüklənmədi: ${uploaded.error}`);
          } else setMessage("Kampaniya saxlanıldı.");
        }}>
          {typeof campaign.reward_image_url === "string" ? <img src={campaign.reward_image_url} alt="Mükafat" className="h-24 w-32 rounded-lg object-cover" /> : null}
          <input className="field" name="title" defaultValue={String(campaign.title ?? "")} placeholder="Başlıq" required />
          <textarea className="field py-2" name="description" defaultValue={String(campaign.description ?? "")} />
          <div className="grid grid-cols-2 gap-2">
            <input className="field" name="stamps_required" type="number" min={1} max={50} defaultValue={Number(campaign.stamps_required ?? 10)} />
            <input className="field" name="min_purchase" type="number" step="0.01" defaultValue={Number(campaign.min_purchase ?? 0)} />
            <input className="field" name="stamps_per_qualifying" type="number" defaultValue={Number(campaign.stamps_per_qualifying ?? 1)} />
            <input className="field" name="max_stamps_per_transaction" type="number" defaultValue={Number(campaign.max_stamps_per_transaction ?? 1)} />
          </div>
          <select className="field" name="award_mode" defaultValue={String(campaign.award_mode ?? "per_purchase")}>
            <option value="per_purchase">Hər alış</option>
            <option value="per_visit">Hər ziyarət</option>
          </select>
          <input className="field" name="reward_title" defaultValue={String(campaign.reward_title ?? "")} placeholder="Mükafat" required />
          <textarea className="field py-2" name="reward_description" defaultValue={String(campaign.reward_description ?? "")} />
          <label className="text-sm">Mükafat şəkli<input className="field mt-1" name="reward_image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" /></label>
          <input className="field" name="reward_valid_days" type="number" defaultValue={Number(campaign.reward_valid_days ?? 30)} />
          <input className="field" name="starts_on" type="date" defaultValue={String(campaign.starts_on ?? "")} />
          <input className="field" name="ends_on" type="date" defaultValue={String(campaign.ends_on ?? "")} />
          <input className="field" name="categories" placeholder="Kateqoriya ID-ləri, vergüllə" defaultValue={(campaign.eligible_category_ids as number[] | undefined)?.join(", ") ?? ""} />
          <label className="text-sm"><input name="is_active" type="checkbox" defaultChecked={Boolean(campaign.is_active)} /> Aktiv</label>
          {campaign.is_example ? <p className="text-sm text-brand">Bu nümunədir.</p> : null}
          <button className="btn btn-brand" type="submit">{campaign.id ? "Saxla" : "Yeni kampaniya"}</button>
        </form>
      ))}
    </div>
  );
}

export function StampManagement({ cards, transactions, rewards }: {
  cards: { id: number; code: string; balance: number; name: string; phone: string }[];
  transactions: { id: number; card_id: number; stamps: number; reason: string; created_at: string }[];
  rewards: { id: number; card_id: number; title: string; status: string; expires_at: string | null }[];
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [cardId, setCardId] = useState(cards[0]?.id ?? 0);
  const card = cards.find((item) => item.id === cardId);
  const history = transactions.filter((item) => item.card_id === cardId);
  const cardRewards = rewards.filter((item) => item.card_id === cardId);
  return <div className="grid gap-5">
    <form className="card grid gap-3 p-4" onSubmit={async (event) => {
      event.preventDefault(); const form = new FormData(event.currentTarget);
      const amount = Number(form.get("amount"));
      const result = await adjustStamps({ code: card?.code ?? "", amount, reason: String(form.get("reason") ?? ""), idempotencyKey: crypto.randomUUID() });
      setMessage(result.ok ? `Düzəliş saxlanıldı. Yeni balans: ${(result.data as { stamp_balance?: number })?.stamp_balance ?? "—"}` : result.error);
      if (result.ok) event.currentTarget.reset();
    }}>
      <h2 className="text-lg">Manual ştamp düzəlişi</h2>
      <label className="text-sm">Müştəri kartı<select className="field mt-1" value={cardId} onChange={(e) => setCardId(Number(e.target.value))}>{cards.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.phone} · {item.balance} ştamp</option>)}</select></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Ştamp (+ əlavə et, − çıxart)<input className="field mt-1" name="amount" type="number" min={-20} max={20} required /></label><label className="text-sm">Audit səbəbi<input className="field mt-1" name="reason" minLength={3} maxLength={300} required /></label></div>
      <p className="text-xs text-muted">Hazırkı balans: {card?.balance ?? 0}. Düzəliş geri qaytarılmır; səbəb və icraçı audit jurnalında saxlanır.</p>
      {message ? <Note text={message} /> : null}<button className="btn btn-brand" type="submit" disabled={!card}>Düzəlişi saxla</button>
    </form>
    <section className="card p-4"><h2 className="text-lg">Müştəri tarixçəsi</h2>{history.length ? <ul className="mt-2 divide-y divide-line text-sm">{history.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{new Date(item.created_at).toLocaleString("az-AZ", { timeZone: "Asia/Baku" })} · {item.reason}</span><strong>{item.stamps > 0 ? "+" : ""}{item.stamps}</strong></li>)}</ul> : <p className="mt-2 text-sm text-muted">Hələ ştamp əməliyyatı yoxdur.</p>}</section>
    <section className="card p-4"><h2 className="text-lg">Mükafatlar</h2>{cardRewards.length ? <ul className="mt-2 divide-y divide-line text-sm">{cardRewards.map((reward) => <li key={reward.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{reward.title}{reward.expires_at ? ` · ${new Date(reward.expires_at).toLocaleDateString("az-AZ")}` : ""}</span><strong>{reward.status === "redemption_pending" ? "Təsdiq gözləyir" : reward.status}</strong></li>)}</ul> : <p className="mt-2 text-sm text-muted">Bu kartda mükafat yoxdur.</p>}</section>
  </div>;
}

export function StaffEditor({ staff }: { staff: { id: number; name: string; role: "owner" | "manager" | "staff"; is_active: boolean }[] }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="grid gap-4">
      <form className="card grid gap-2 p-3" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await createStaffAccount({
          name: String(form.get("name")),
          email: String(form.get("email")),
          password: String(form.get("password")),
          role: form.get("role") === "manager" ? "manager" : "staff",
        });
        setMessage(result.ok ? "İşçi yaradıldı. Şifrə bir daha göstərilmir." : result.error);
        if (result.ok) event.currentTarget.reset();
      }}>
        <input className="field" name="name" placeholder="Ad" required />
        <input className="field" name="email" type="email" placeholder="E-poçt" required />
        <input className="field" name="password" type="password" placeholder="Şifrə" required />
        <select className="field" name="role"><option value="staff">staff</option><option value="manager">manager</option></select>
        <button className="btn btn-brand" type="submit">Yarat</button>
      </form>
      <Note text={message} />
      {staff.map((person) => (
        <form key={person.id} className="card flex flex-wrap items-center gap-2 p-3" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await setStaffActive({ id: person.id, is_active: form.get("active") === "on", role: String(form.get("role")) as "owner" | "manager" | "staff" });
          setMessage(result.ok ? "Yeniləndi." : result.error);
        }}>
          <span className="font-medium">{person.name}</span>
          <select className="field" name="role" defaultValue={person.role}><option value="owner">owner</option><option value="manager">manager</option><option value="staff">staff</option></select>
          <label className="text-sm"><input name="active" type="checkbox" defaultChecked={person.is_active} /> Aktiv</label>
          <button className="btn" type="submit">Saxla</button>
        </form>
      ))}
    </div>
  );
}

export function TranslationEditor({ saved }: { saved: Record<string, { az: string | null; en: string | null; ru: string | null }> }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">Menyu adlarının Azərbaycan orijinalı burada avtomatik dəyişmir. Məhsul EN/RU sahələri menyu bölməsindədir.</p>
      <Note text={message} />
      {translationRows.map((row) => (
        <form key={row[0]} className="card grid gap-2 p-3" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await saveTranslation({ key: row[0], az: String(form.get("az") ?? ""), en: String(form.get("en") ?? ""), ru: String(form.get("ru") ?? "") });
          setMessage(result.ok ? `${row[0]} saxlanıldı.` : result.error);
        }}>
          <p className="text-xs text-muted">{row[0]}</p>
          <input className="field" name="az" defaultValue={saved[row[0]]?.az ?? row[1]} />
          <input className="field" name="en" defaultValue={saved[row[0]]?.en ?? row[2]} />
          <input className="field" name="ru" defaultValue={saved[row[0]]?.ru ?? row[3]} />
          <button className="btn" type="submit">Saxla</button>
        </form>
      ))}
    </div>
  );
}

export function GalleryEditor() {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form className="grid gap-2" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      form.set("kind", "gallery");
      const result = await uploadImage(form);
      setMessage(result.ok ? "Qalereyaya əlavə olundu." : result.error);
    }}>
      <input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required />
      <input className="field" name="alt" placeholder="Alt mətn" />
      <button className="btn btn-brand" type="submit">Yüklə</button>
      <Note text={message} />
    </form>
  );
}

export function BrandUpload({ kind }: { kind: "logo" | "cover" }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form className="flex gap-2" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      form.set("kind", kind);
      const result = await uploadImage(form);
      setMessage(result.ok ? "Yükləndi." : result.error);
    }}>
      <input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required />
      <button className="btn" type="submit">{kind}</button>
      <Note text={message} />
    </form>
  );
}

export function RemoveGalleryButton({ id }: { id: number }) {
  return <button className="btn" type="button" onClick={() => void removeGallery(id)}>Sil</button>;
}

export function ReverseForm({ id }: { id: number }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form className="mt-2 flex gap-2" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const result = await reverseStamp({ id, reason: String(form.get("reason")), idempotencyKey: crypto.randomUUID() });
      setMessage(result.ok ? "Geri alındı. Köhnə sətir silinmədi." : result.error);
    }}>
      <input className="field" name="reason" placeholder="Səbəb" required />
      <button className="btn" type="submit">Geri al</button>
      <Note text={message} />
    </form>
  );
}
