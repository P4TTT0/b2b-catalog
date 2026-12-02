import { io } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import type {
  CategoryAccentKey,
  CategoryIconKey,
} from "@/catalog/categoryStyle";

export type AdminCategory = {
  id: string;
  slug: string;
  name: string;
  // Of the category itself and, for a top-level one, all its subcategories.
  products: number;
};

// Only a top-level category has an icon and a color.
export type AdminCategoryNode = AdminCategory & {
  icon: CategoryIconKey;
  accent: CategoryAccentKey;
  children: AdminCategory[];
};

type CategoryRecord = {
  id: string;
  slug: string;
  parent_id: string | null;
  name: string;
  icon: CategoryIconKey;
  accent: CategoryAccentKey;
  products: { count: number }[];
};

// Server only. The two levels in display order, each with how many products it holds.
export async function getAdminCategories(): Promise<AdminCategoryNode[]> {
  await io();
  const client = await createSessionClient();
  const { data, error } = await client
    .from("categories")
    .select(
      "id, slug, parent_id, name, icon, accent, products!products_category_id_fkey(count)",
    )
    .order("position")
    .order("name")
    .overrideTypes<CategoryRecord[], { merge: false }>();
  if (error) throw error;

  const own = (row: CategoryRecord): AdminCategory => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    products: row.products[0]?.count ?? 0,
  });
  return data
    .filter((row) => row.parent_id === null)
    .map((top) => {
      const children = data.filter((row) => row.parent_id === top.id).map(own);
      const self = own(top);
      return {
        ...self,
        icon: top.icon,
        accent: top.accent,
        products: self.products + children.reduce((n, c) => n + c.products, 0),
        children,
      };
    });
}
