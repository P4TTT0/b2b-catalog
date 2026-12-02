import type { MetadataRoute } from "next";

import { getCategoryTree } from "@/catalog/categories";
import { siteUrl } from "@/catalog/seo";
import { getClient } from "@/catalog/supabase";

// The API returns at most this many rows per request (max_rows in supabase/config.toml and in the cloud project).
const PAGE_SIZE = 1000;

// Every page of the public catalog: home, the listing, each category and subcategory, and each visible product.
// getCategoryTree runs io(), so the sitemap is built per request and the build needs no database.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const tree = await getCategoryTree();
  const products = await visibleProducts();

  const url = siteUrl();
  const categories = tree.flatMap((category) => [
    category,
    ...category.children,
  ]);
  return [
    { url: `${url}/` },
    { url: `${url}/categorias` },
    ...categories.map(({ slug }) => ({ url: `${url}/categorias/${slug}` })),
    // Next writes each URL into the XML unescaped, and one "&" in a code would make Google reject the whole sitemap.
    ...products.map(({ code, updated_at }) => ({
      url: `${url}/productos/${encodeURIComponent(code.toLowerCase())}`,
      lastModified: updated_at,
    })),
  ];
}

async function visibleProducts() {
  const products: { code: string; updated_at: string }[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await getClient()
      .from("products")
      .select("code, updated_at")
      .eq("is_active", true)
      .order("code")
      .range(from, from + PAGE_SIZE - 1)
      .returns<{ code: string; updated_at: string }[]>();
    if (error) throw error;
    products.push(...data);
    if (data.length < PAGE_SIZE) return products;
  }
}
