import { mkdirSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { buildCatalog } from "../src/data/catalog.mjs";

const dir = new URL("../public/menu/", import.meta.url);
mkdirSync(dir, { recursive: true });

const products = buildCatalog().flatMap((category) =>
  category.products.map((product) => ({ slug: product.slug, name: product.name, category: category.name })),
);

function bigEnough(file) {
  try {
    return statSync(file).size > 8000;
  } catch {
    return false;
  }
}

for (const product of products) {
  const file = new URL(`${product.slug}.jpg`, dir);
  if (bigEnough(file)) {
    console.log("skip", product.slug);
    continue;
  }
  const prompt = `Photorealistic restaurant food photograph of ${product.name}, ${product.category}, served as that exact dish, natural warm light, no text, no logo, no watermark`;
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=960&height=720&nologo=true&seed=${product.slug.length * 17}`;
  let saved = false;
  for (let attempt = 0; attempt < 6 && !saved; attempt += 1) {
    const response = await fetch(url);
    const type = response.headers.get("content-type") || "";
    const bytes = Buffer.from(await response.arrayBuffer());
    if (response.ok && type.includes("image") && bytes.length > 8000) {
      await writeFile(file, bytes);
      console.log("ok", product.slug, bytes.length);
      saved = true;
    } else {
      console.log("wait", product.slug, response.status, bytes.length);
      await new Promise((resolve) => setTimeout(resolve, 48000));
    }
  }
  if (!saved) console.log("fail", product.slug);
  await new Promise((resolve) => setTimeout(resolve, 47000));
}
