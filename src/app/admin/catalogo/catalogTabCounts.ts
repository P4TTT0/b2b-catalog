import { io } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";

export type CatalogTabCounts = {
  products: number;
  // Listed products without a category: the site hides them.
  unfiled: number;
  categories: number;
  subcategories: number;
};

// Server only. What the catalog tabs show next to their names.
export async function getCatalogTabCounts(): Promise<CatalogTabCounts> {
  await io();
  const client = await createSessionClient();
  const count = { count: "exact", head: true } as const;
  const [products, unfiled, categories, subcategories] = await Promise.all([
    client.from("products").select("code", count).eq("is_listed", true),
    client
      .from("products")
      .select("code", count)
      .eq("is_listed", true)
      .is("category_id", null),
    client.from("categories").select("id", count).is("parent_id", null),
    client.from("categories").select("id", count).not("parent_id", "is", null),
  ]);
  for (const result of [products, unfiled, categories, subcategories]) {
    if (result.error) throw result.error;
  }
  return {
    products: products.count ?? 0,
    unfiled: unfiled.count ?? 0,
    categories: categories.count ?? 0,
    subcategories: subcategories.count ?? 0,
  };
}
