import { mkdirSync, writeFileSync } from "node:fs";
import { buildCatalog, featuredSlugs } from "../src/data/catalog.mjs";

function quote(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

const categories = buildCatalog();
const lines = [
  "-- Generated from src/data/menu.mjs. Re-run: npm run seed:sql",
  "begin;",
];
for (const category of categories) {
  lines.push(`insert into public.v3_buxur_categories (slug, name_az, sort, is_published) values (${quote(category.slug)}, ${quote(category.name)}, ${category.sort}, true);`);
  for (const product of category.products) {
    const price = product.price == null ? "null" : String(product.price);
    lines.push(`insert into public.v3_buxur_products (category_id, slug, name_az, description_az, price, currency, image_status, is_available, sort) select id, ${quote(product.slug)}, ${quote(product.name)}, '', ${price}, 'AZN', 'missing', true, ${product.sort} from public.v3_buxur_categories where slug = ${quote(category.slug)};`);
    for (const variant of product.variants) {
      lines.push(`insert into public.v3_buxur_product_variants (product_id, name_az, price, is_available, sort) select id, ${quote(variant.name)}, ${variant.price}, true, ${variant.sort} from public.v3_buxur_products where slug = ${quote(product.slug)};`);
    }
  }
}
lines.push(`update public.v3_buxur_restaurant_settings set homepage = jsonb_set(homepage, '{featured_slugs}', ${quote(JSON.stringify(featuredSlugs()))}::jsonb) where id = 1;`);
lines.push("commit;");
mkdirSync(new URL("../supabase/seed/", import.meta.url), { recursive: true });
writeFileSync(new URL("../supabase/seed/menu.sql", import.meta.url), lines.join("\n") + "\n");

const report = ["# Buxur product image coverage", "", "No product photograph was assigned. A picture is only stored after an admin upload of a matching photo.", "", "| Category | Product | Image status | Image path |", "| --- | --- | --- | --- |"];
for (const category of categories) {
  for (const product of category.products) {
    report.push(`| ${category.name.replaceAll("|", "/")} | ${product.name.replaceAll("|", "/")} | missing | |`);
  }
}
const ready = 0;
report.push("", `Ready: ${ready}. Missing: ${categories.reduce((sum, category) => sum + category.products.length, 0)}. Coverage is not complete.`);
mkdirSync(new URL("../reports/", import.meta.url), { recursive: true });
writeFileSync(new URL("../reports/image-coverage.md", import.meta.url), report.join("\n") + "\n");
console.log(`seeded ${categories.reduce((sum, category) => sum + category.products.length, 0)} products`);
