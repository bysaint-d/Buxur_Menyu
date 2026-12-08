"use client";

import { useEffect, useMemo, useState } from "react";
import type { CategoryView, ProductView } from "@/lib/data";
import { formatAzn, priceLabel } from "@/lib/rules.mjs";
import { useSite } from "@/components/site";

export function MenuBrowser({ categories }: { categories: CategoryView[] }) {
  const site = useSite();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"list" | "photos">(categories.some((category) => category.products.some((item) => item.imageUrl)) ? "photos" : "list");
  const [product, setProduct] = useState<ProductView | null>(null);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("az");
    return categories
      .map((category) => ({
        ...category,
        products: category.products.filter((item) => !needle || `${item.name} ${item.description}`.toLocaleLowerCase("az").includes(needle)),
      }))
      .filter((category) => category.products.length > 0);
  }, [categories, query]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setProduct(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function open(item: ProductView) {
    setProduct(item);
    setVariantId(item.variants.length === 1 ? item.variants[0].id : null);
    setQuantity(1);
  }

  function add() {
    if (!product || !product.available) return;
    const variant = product.variants.find((item) => item.id === variantId) ?? null;
    if (product.variants.length > 0 && !variant) return;
    site.addLine({
      key: `${product.id}:${variant?.id ?? ""}`,
      productId: product.id,
      variantId: variant?.id ?? null,
      name: product.name,
      variantName: variant?.name ?? null,
      unitPrice: variant ? variant.price : product.price ?? 0,
    }, quantity);
    setProduct(null);
  }

  const chosen = product?.variants.find((item) => item.id === variantId) ?? null;
  const canAdd = Boolean(product?.available) && (product?.variants.length ? Boolean(chosen) : product?.price != null);

  return (
    <div className="rise mx-auto max-w-6xl px-4 py-8 md:px-8">
      <h1 className="text-4xl md:text-5xl">{site.t("nav_menu")}</h1>
      <div className="mt-6 md:grid md:grid-cols-[200px_1fr] md:gap-10">
      <nav className="mb-4 hidden md:block" aria-label={site.t("nav_menu")}>
        {filtered.map((category) => (
          <a key={category.slug} href={`#cat-${category.slug}`} className="flex min-h-10 items-center text-sm text-muted hover:text-ink">{category.name}</a>
        ))}
      </nav>
      <div className="space-y-4">
        <label className="sr-only" htmlFor="menu-search">{site.t("search")}</label>
        <input id="menu-search" className="field" placeholder={site.t("search")} value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="flex rounded-xl bg-soft p-1" role="group" aria-label={site.t("photos")}>
          <button className={`min-h-10 flex-1 rounded-lg text-sm ${mode === "photos" ? "bg-surface font-semibold" : "text-muted"}`} type="button" aria-pressed={mode === "photos"} onClick={() => setMode("photos")}>{site.t("photos")}</button>
          <button className={`min-h-10 flex-1 rounded-lg text-sm ${mode === "list" ? "bg-surface font-semibold" : "text-muted"}`} type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}>{site.t("list")}</button>
        </div>
        <div className="sticky top-16 z-20 -mx-4 flex gap-2 overflow-x-auto bg-bg/95 px-4 py-2 md:hidden">
          {filtered.map((category) => (
            <a key={category.slug} href={`#cat-${category.slug}`} className="shrink-0 rounded-full border border-line bg-surface px-3 py-2 text-sm">{category.name}</a>
          ))}
        </div>
        {filtered.length === 0 ? <p className="text-sm text-muted">{site.t("nothing")}</p> : null}
        {filtered.map((category) => (
          <section key={category.slug} id={`cat-${category.slug}`} className="scroll-mt-16">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{category.name}</h2>
            <ul className="mt-2 grid gap-3 sm:grid-cols-2">
              {category.products.map((item) => (
                <li key={item.id}>
                  <button className="tile block w-full overflow-hidden text-left" type="button" onClick={() => open(item)}>
                    {mode === "photos" && item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="aspect-[16/10] w-full object-cover" style={{ objectPosition: item.imageFocus }} />
                    ) : null}
                    <span className="block p-3">
                      <span className="line-clamp-2 font-medium leading-snug">{item.name}</span>
                      {item.description ? <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{item.description}</span> : null}
                      <span className="mt-1.5 block font-semibold tabular-nums text-brand">{item.available ? priceLabel(item) : site.t("sold_out")}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      </div>
      {product ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/35 sm:items-stretch sm:justify-end" role="presentation" onMouseDown={() => setProduct(null)}>
          <div className="rise flex max-h-[94dvh] w-full max-w-[420px] flex-col overflow-hidden rounded-t-3xl bg-bg sm:h-full sm:max-h-none sm:rounded-none" role="dialog" aria-modal="true" aria-labelledby="product-title" onMouseDown={(event) => event.stopPropagation()}>
            {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="aspect-[16/10] w-full object-cover" style={{ objectPosition: product.imageFocus }} /> : null}
            <div className="flex-1 overflow-auto px-5 py-4">
              <h2 id="product-title" className="text-2xl tracking-tight">{product.name}</h2>
              {product.description ? <p className="mt-2 text-sm text-muted">{product.description}</p> : null}
              {product.variants.length > 0 ? (
                <fieldset className="mt-4">
                  <legend className="text-xs font-semibold uppercase tracking-wide text-muted">{site.t("choose")}</legend>
                  <div className="mt-2 grid gap-2">
                    {product.variants.filter((item) => item.available).map((item) => (
                      <label key={item.id} className="tile flex min-h-14 items-center justify-between px-3.5">
                        <span className="font-medium"><input className="mr-2" type="radio" name="variant" checked={variantId === item.id} onChange={() => setVariantId(item.id)} />{item.name}</span>
                        <span className="font-semibold tabular-nums">{formatAzn(item.price)}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : <p className="mt-4 text-lg font-semibold tabular-nums text-brand">{formatAzn(product.price)}</p>}
            </div>
            <div className="flex items-center gap-3 border-t border-line bg-surface p-4">
              <button className="btn min-w-11 border border-line" type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} aria-label={site.t("qty")}>−</button>
              <span className="w-6 text-center">{quantity}</span>
              <button className="btn min-w-11 border border-line" type="button" onClick={() => setQuantity((value) => Math.min(20, value + 1))} aria-label={site.t("qty")}>+</button>
              <button className="btn btn-brand flex-1" type="button" disabled={!canAdd} onClick={add}>{site.t("add")}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
