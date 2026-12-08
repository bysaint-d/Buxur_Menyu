import { readdirSync, statSync, writeFileSync } from "node:fs";
import { buildCatalog } from "../src/data/catalog.mjs";

const files = new Map(
  readdirSync("public/menu")
    .filter((name) => name.endsWith(".jpg"))
    .map((name) => [name.slice(0, -4), statSync(`public/menu/${name}`).size]),
);

const products = buildCatalog().flatMap((category) =>
  category.products.map((product) => ({ slug: product.slug, name: product.name, category: category.name })),
);

const manifest = {};
const missing = [];
const tiny = [];
for (const product of products) {
  const size = files.get(product.slug);
  if (!size) missing.push(product);
  else if (size < 8000) tiny.push({ ...product, size });
  else manifest[product.slug] = "pending";
}

writeFileSync("src/data/menu-images.json", `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ files: files.size, products: products.length, mapped: Object.keys(manifest).length, missing: missing.length, tiny: tiny.length }, null, 2));
if (missing.length) console.log(missing.map((item) => item.slug).join("\n"));
if (tiny.length) console.log(tiny);
