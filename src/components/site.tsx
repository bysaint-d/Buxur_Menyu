"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { placeOrder } from "@/lib/actions/guest";
import { setLanguage } from "@/lib/actions/guest";
import type { SettingsView } from "@/lib/data";
import { translate, type DictKey, type Lang, type Pack } from "@/lib/i18n";
import { formatAzn } from "@/lib/rules.mjs";

export type CartLine = {
  key: string;
  productId: string;
  variantId: string | null;
  name: string;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
};

type SiteValue = {
  lang: Lang;
  t: (key: DictKey) => string;
  settings: SettingsView;
  source: "local" | "database";
  lines: CartLine[];
  addLine: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQty: (key: string, quantity: number) => void;
  clear: () => void;
  openCart: () => void;
};

const SiteContext = createContext<SiteValue | null>(null);
export function useSite() {
  const value = useContext(SiteContext);
  if (!value) throw new Error("Site context missing");
  return value;
}

const STORAGE = "buxur-cart-v1";

export function SiteProviders({
  lang,
  pack,
  settings,
  source,
  children,
}: {
  lang: Lang;
  pack: Pack;
  settings: SettingsView;
  source: "local" | "database";
  children: ReactNode;
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();
    if (!url || !key) return;

    const supabase = createBrowserClient(url, key);
    const channel = supabase.channel("buxur-public-menu-live");
    for (const table of [
      "v3_buxur_categories",
      "v3_buxur_products",
      "v3_buxur_product_variants",
      "v3_buxur_restaurant_settings",
      "v3_buxur_gallery",
      "v3_buxur_loyalty_campaigns",
      "v3_buxur_translations",
    ]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => router.refresh());
    }
    channel.subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [router]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE);
      if (saved) {
        const parsed = JSON.parse(saved) as CartLine[];
        if (Array.isArray(parsed)) {
          // Client-only storage; reading it during render would mismatch the server HTML.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setLines(parsed);
        }
      }
    } catch {
      localStorage.removeItem(STORAGE);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE, JSON.stringify(lines));
  }, [lines, ready]);

  const value = useMemo<SiteValue>(() => ({
    lang,
    t: (key) => translate(lang, key, pack),
    settings,
    source,
    lines,
    addLine: (line, quantity = 1) => {
      const amount = Math.min(20, Math.max(1, quantity));
      setLines((current) => {
        const found = current.find((item) => item.key === line.key);
        if (!found) return [...current, { ...line, quantity: amount }];
        return current.map((item) => item.key === line.key ? { ...item, quantity: Math.min(20, item.quantity + amount) } : item);
      });
    },
    setQty: (key, quantity) => {
      setLines((current) => quantity <= 0
        ? current.filter((item) => item.key !== key)
        : current.map((item) => item.key === key ? { ...item, quantity: Math.min(20, quantity) } : item));
    },
    clear: () => setLines([]),
    openCart: () => setCartOpen(true),
  }), [lang, pack, settings, source, lines]);

  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  if (path.startsWith("/admin_buxur")) {
    return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
  }
  const nav = [
    ["/", "nav_home"],
    ["/menyu", "nav_menu"],
    ["/rezervasiya", "nav_reserve"],
    ["/loyalliq", "nav_card"],
    ["/elaqe", "nav_contact"],
  ] as const;

  return (
    <SiteContext.Provider value={value}>
      <a className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-surface focus:px-3 focus:py-2" href="#main">{value.t("skip")}</a>
      <div className="site min-h-dvh">
        <header className="sticky top-0 z-40 border-b border-line/80 bg-bg/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 md:px-8">
            <Link href="/" className="font-serif text-lg tracking-[0.14em]">{settings.name}</Link>
            <nav className="hidden items-center gap-6 text-sm md:flex" aria-label="Main">
              {nav.map(([href, key]) => (
                <Link key={href} href={href} className={path === href ? "font-semibold" : "text-muted"}>{value.t(key)}</Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-1">
              {(["az", "en", "ru"] as const).map((item) => (
                <form key={item} action={setLanguage}>
                  <input type="hidden" name="lang" value={item} />
                  <button className={`min-h-11 px-1.5 text-xs uppercase ${item === lang ? "font-semibold text-ink" : "text-muted"}`} type="submit">{item}</button>
                </form>
              ))}
              <Link href="/hesab" className="hidden min-h-11 items-center px-2 text-sm md:inline-flex">{value.t("account")}</Link>
              <button className="btn btn-brand relative inline-flex min-h-11 min-w-11 items-center justify-center px-3" type="button" onClick={() => setCartOpen(true)} aria-label={`${value.t("cart")}, ${count}`}>
                <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2l2.3 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="19" cy="21" r="1"/></svg>
                <span className="ml-1 min-w-4 text-sm tabular-nums">{count}</span>
              </button>
              <button className="btn border border-line md:hidden" type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{value.t("nav_menu")}</button>
            </div>
          </div>
          {menuOpen ? (
            <nav className="border-t border-line px-4 py-2 md:hidden" aria-label="Mobile">
              {nav.map(([href, key]) => (
                <Link key={href} href={href} className="flex min-h-12 items-center text-base" onClick={() => setMenuOpen(false)}>{value.t(key)}</Link>
              ))}
              <Link href="/hesab" className="flex min-h-12 items-center" onClick={() => setMenuOpen(false)}>{value.t("account")}</Link>
            </nav>
          ) : null}
        </header>
        <div id="main">{children}</div>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 py-4 text-center text-sm">
            <p>{settings.footer_text || settings.name}</p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
              <a className="inline-flex min-h-11 items-center" href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`}>{settings.phone}</a>
              {settings.whatsapp ? <a className="inline-flex min-h-11 items-center" href={`https://wa.me/${settings.whatsapp.replace(/\D/g, "")}`} rel="noopener noreferrer">WhatsApp</a> : null}
              {settings.instagram ? (
                <a href={settings.instagram} rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" /></svg>
                  Instagram
                </a>
              ) : null}
            </div>
          </div>
        </footer>
      </div>
      {cartOpen ? <CartSheet onClose={() => setCartOpen(false)} /> : null}
    </SiteContext.Provider>
  );
}

function CartSheet({ onClose }: { onClose: () => void }) {
  const site = useSite();
  const total = site.lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const enabled = site.settings.order_types.filter((item) => item.enabled);
  const [orderType, setOrderType] = useState(enabled[0]?.id ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [table, setTable] = useState("");
  const [notes, setNotes] = useState("");
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState<{ code: string; total: number } | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const result = await placeOrder({
      customerName: name,
      phone,
      orderType,
      tableNumber: table,
      notes,
      idempotencyKey: key,
      items: site.lines.map((line) => ({ productId: line.productId, variantId: line.variantId, quantity: line.quantity })),
    });
    setPending(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    const data = result.data as { code: string; total: number };
    setDone({ code: data.code, total: Number(data.total) });
    site.clear();
    setKey(crypto.randomUUID());
  }

  const label = (id: string) => {
    const row = enabled.find((item) => item.id === id);
    if (!row) return id;
    if (site.lang === "en") return row.label_en;
    if (site.lang === "ru") return row.label_ru;
    return row.label_az;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/35 sm:items-stretch sm:justify-end" role="presentation" onMouseDown={onClose}>
      <div className="rise flex h-[min(92dvh,52rem)] w-full max-w-[420px] flex-col overflow-hidden rounded-t-3xl bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:h-full sm:rounded-none" role="dialog" aria-modal="true" aria-label={site.t("cart")} onMouseDown={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl">{site.t("cart")}</h2>
          <button className="btn" type="button" onClick={onClose}>{site.t("close")}</button>
        </div>
        {done ? (
          <div className="card p-4">
            <p className="font-semibold">{site.t("order_ok")}</p>
            <p className="mt-2">{site.t("code")}: {done.code}</p>
            <p>{site.t("total")}: {formatAzn(done.total)}</p>
            <p className="mt-3 text-sm text-muted">{site.t("pay_note")}</p>
            <p className="text-sm text-muted">{site.t("no_notice")}</p>
          </div>
        ) : site.lines.length === 0 ? <p>{site.t("empty_cart")}</p> : (
          <form className="flex min-h-0 flex-1 flex-col gap-3" onSubmit={submit}>
            <div className="min-h-0 flex-1 space-y-3 overflow-auto pb-2">
            <ul className="space-y-3">
              {site.lines.map((line) => (
                <li key={line.key} className="card flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{line.name}</p>
                    {line.variantName ? <p className="text-sm text-muted">{line.variantName}</p> : null}
                    <p className="text-sm text-muted">{formatAzn(line.unitPrice)} × {line.quantity}</p>
                    <p className="text-sm font-semibold tabular-nums">{formatAzn(line.unitPrice * line.quantity)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <div className="flex items-center gap-1">
                      <button className="btn min-h-10 min-w-10" type="button" disabled={line.quantity <= 1} onClick={() => site.setQty(line.key, line.quantity - 1)} aria-label={`${site.t("remove")} ${line.name}`}>−</button>
                      <span className="w-6 text-center tabular-nums" aria-live="polite">{line.quantity}</span>
                      <button className="btn min-h-10 min-w-10" type="button" disabled={line.quantity >= 20} onClick={() => site.setQty(line.key, line.quantity + 1)} aria-label={`${site.t("qty")} ${line.name}`}>+</button>
                    </div>
                    <button className="min-h-9 px-2 text-xs text-muted underline" type="button" onClick={() => site.setQty(line.key, 0)}>{site.t("remove")}</button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t border-line pt-2 font-semibold"><span>{site.t("subtotal")}</span><span className="tabular-nums">{formatAzn(total)}</span></div>
            <div className="flex justify-between text-lg font-semibold"><span>{site.t("total")}</span><span className="tabular-nums">{formatAzn(total)}</span></div>
            <label className="text-sm">{site.t("name")}<input className="field mt-1" required value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label className="text-sm">{site.t("phone")}<input className="field mt-1" required inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
            {enabled.length > 0 ? (
              <label className="text-sm">
                {site.lang === "az" ? "Sifariş növü" : site.lang === "ru" ? "Тип заказа" : "Order type"}
                <select className="field mt-1" value={orderType} onChange={(event) => setOrderType(event.target.value)}>
                  {enabled.map((item) => <option key={item.id} value={item.id}>{label(item.id)}</option>)}
                </select>
              </label>
            ) : null}
            {orderType === "table" ? <label className="text-sm">{site.t("table")}<input className="field mt-1" required value={table} onChange={(event) => setTable(event.target.value)} /></label> : null}
            <label className="text-sm">{site.t("notes")}<textarea className="field mt-1 py-2" maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
            {message ? <p className="text-sm text-brand" role="alert">{message}</p> : null}
            </div>
            <div className="flex gap-2">
              <button className="btn" type="button" onClick={site.clear}>{site.t("clear")}</button>
              <button className="btn btn-brand flex-1" type="submit" disabled={pending || enabled.length === 0}>{pending ? site.t("loading") : site.t("submit_order")}</button>
            </div>
            <p className="text-xs text-muted">{site.t("pay_note")} {site.t("no_notice")}</p>
          </form>
        )}
      </div>
    </div>
  );
}
