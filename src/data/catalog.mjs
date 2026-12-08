import { rawMenu, featuredNames } from "./menu.mjs";
import { slugify } from "../lib/rules.mjs";

export function buildCatalog() {
  return rawMenu.map(([name, products], categoryIndex) => {
    const categorySlug = slugify(name);
    const seen = new Set();
    return {
      slug: categorySlug,
      name,
      sort: categoryIndex,
      products: products.map((row, productIndex) => {
        const [productName, price, variants] = row;
        let slug = `${categorySlug}-${slugify(productName)}`;
        if (seen.has(slug)) slug = `${slug}-${productIndex + 1}`;
        seen.add(slug);
        return {
          slug,
          name: productName,
          price,
          description: "",
          sort: productIndex,
          variants: (variants ?? []).map(([variantName, variantPrice], variantIndex) => ({
            slug: slugify(variantName),
            name: variantName,
            price: variantPrice,
            sort: variantIndex,
          })),
        };
      }),
    };
  });
}

export function featuredSlugs() {
  const catalog = buildCatalog();
  return featuredNames.map((name) => {
    for (const category of catalog) {
      const product = category.products.find((item) => item.name === name);
      if (product) return product.slug;
    }
    return null;
  }).filter(Boolean);
}

export { featuredNames };
