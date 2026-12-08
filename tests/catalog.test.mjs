import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { buildCatalog } from "../src/data/catalog.mjs";
import { buildSlots, parseLoyaltyCode, priceLabel, rewardsFromBalance, stampsForPurchase } from "../src/lib/rules.mjs";

const catalog = buildCatalog();
const products = catalog.flatMap((category) => category.products.map((product) => ({ ...product, category: category.name })));

test("every product has its own review photograph", () => {
  const manifest = JSON.parse(readFileSync(new URL("../src/data/menu-images.json", import.meta.url), "utf8"));
  const files = new Set(readdirSync(new URL("../public/menu", import.meta.url)).filter((name) => name.endsWith(".jpg")));
  assert.equal(Object.keys(manifest).length, products.length);
  for (const product of products) {
    assert.equal(manifest[product.slug], "pending");
    assert.equal(files.has(`${product.slug}.jpg`), true);
  }
});

test("imports every supplied product once", () => {
  assert.equal(catalog.length, 25);
  assert.equal(products.length, 162);
  const keys = products.map((product) => `${product.category}|${product.name}`);
  assert.equal(new Set(keys).size, keys.length);
});

test("keeps exact prices and the Sezar choice", () => {
  const find = (category, name) => products.find((product) => product.category === category && product.name === name);
  assert.equal(find("Səhər yeməyi", "Kükü").price, 5.5);
  assert.equal(find("Səhər yeməyi", "Səhər yeməyi (4 nəfər üçün)").price, 55);
  assert.equal(find("Paxlava", "Südlü paxlava (3 əd.)").price, 10.5);
  assert.equal(find("Paxlava", "Fıstıqlı paxlava (3 əd.)").price, 8.5);
  assert.equal(find("İsti içkilər — Qəhvə", "Espresso").price, 3.5);
  assert.equal(find("İsti içkilər — Qəhvə", "Turkish coffee").price, 4.5);
  assert.equal(find("Avropa mətbəxi", "Leanardo").price, 15);
  assert.equal(find("Avropa mətbəxi", "Salmon steyk").price, 35);
  assert.equal(find("Fast Food", "Clab sendviç").price, 12);
  assert.equal(find("Soyuq içkilər — Ev sayağı limonad", "Mango / Marakuya").price, 8);
  const sezar = find("Salatlar", "Sezar salat (Toyuq / Krevet)");
  assert.equal(sezar.price, null);
  assert.deepEqual(sezar.variants.map((variant) => [variant.name, variant.price]), [["Toyuq", 14], ["Krevet", 17]]);
  assert.equal(priceLabel(sezar), "14 / 17 AZN");
  assert.equal(products.every((product) => product.description === ""), true);
});

test("stamp math follows the campaign instead of a fixed free drink", () => {
  const campaign = { min_purchase: 10, stamps_per_qualifying: 2, max_stamps_per_transaction: 3, is_active: true };
  assert.equal(stampsForPurchase(9, campaign).ok, false);
  assert.equal(stampsForPurchase(20, campaign).stamps, 2);
  assert.equal(stampsForPurchase(20, { ...campaign, stamps_per_qualifying: 5 }).stamps, 3);
  assert.deepEqual(rewardsFromBalance(17, 8), { rewards: 2, remainder: 1 });
});

test("reservation slots respect blocks, lead time, and overlap", () => {
  const hours = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, open: "12:00", close: "14:00", closed: false }));
  const slots = buildSlots({
    date: "2026-12-08",
    hours,
    openDays: [0, 1, 2, 3, 4, 5, 6],
    slotMinutes: 30,
    durationMinutes: 60,
    leadMinutes: 0,
    maxCovers: 10,
    blockedTimes: ["12:30"],
    existing: [{ time: "12:00", guests: 8, status: "confirmed" }],
    now: new Date("2026-12-08T07:00:00.000Z"),
  });
  assert.deepEqual(slots.map((slot) => slot.time), ["12:00", "13:00", "13:30"]);
  assert.equal(slots[0].remaining, 2);
  assert.equal(slots[1].remaining, 10);
});

test("loyalty codes reject raw personal data", () => {
  assert.equal(parseLoyaltyCode("buxur:card:" + "a".repeat(32))?.kind, "card");
  assert.equal(parseLoyaltyCode("buxur:reward:" + "ab".repeat(16))?.kind, "reward");
  assert.equal(parseLoyaltyCode('{"phone":"+994501112233"}'), null);
  assert.equal(parseLoyaltyCode("buxur:card:short"), null);
});

test("sql protects private tables and does not trust user metadata", () => {
  const sql = readdirSync(new URL("../supabase/migrations/", import.meta.url))
    .filter((name) => name.endsWith(".sql"))
    .map((name) => readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"))
    .join("\n");
  const tables = [...sql.matchAll(/create table public\.(v3_buxur_[a-z_]+)/g)].map((match) => match[1]);
  assert.equal(new Set(tables).size, 20);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /force row level security/);
  for (const table of tables) assert.match(sql, new RegExp(table));
  assert.match(sql, /v3_buxur_staff_role\(\)/);
  assert.doesNotMatch(sql, /user_metadata/);
  assert.match(sql, /v3-buxur-assets/);
  assert.match(sql, /v3_buxur_products/);
  assert.doesNotMatch(sql, /grant select on public\.v3_buxur_orders to anon/);
});

test("service role stays on the server", () => {
  const files = walk(new URL("../src/", import.meta.url));
  const offenders = files.filter((file) => {
    const text = readFileSync(file, "utf8");
    return text.includes("use client") && text.includes("SUPABASE_SERVICE_ROLE_KEY");
  });
  assert.deepEqual(offenders, []);
  assert.match(readFileSync(new URL("../src/lib/supabase/admin.ts", import.meta.url), "utf8"), /server-only/);
  const bundled = files.filter((file) => file.endsWith(".tsx") || file.endsWith(".ts")).map((file) => readFileSync(file, "utf8")).join("\n");
  assert.doesNotMatch(bundled, /chaimood\.supabase\.co/i);
});

function walk(url, found = []) {
  for (const entry of readdirSync(url, { withFileTypes: true })) {
    const next = new URL(`${url.href.replace(/\/$/, "")}/${entry.name}`);
    if (entry.isDirectory()) walk(next, found);
    else found.push(next.pathname.startsWith("/") && process.platform === "win32" ? decodeURIComponent(next.pathname.slice(1)) : decodeURIComponent(next.pathname));
  }
  return found;
}
