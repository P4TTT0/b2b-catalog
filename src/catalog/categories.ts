import { io } from "next/cache";
import { cache } from "react";

import { buildCategoryTree, type CategoryRow } from "./categoryTree";
import type { CategoryAccentKey, CategoryIconKey } from "./categoryStyle";
import { getClient } from "./supabase";

export type Subcategory = { slug: string; name: string };

// A top-level category: the only level with an icon and a color, the ones every product surface shows.
export type Category = Subcategory & {
  icon: CategoryIconKey;
  accent: CategoryAccentKey;
};

// A top-level category with its subcategories (at most two levels). The id is public data used to scope product queries.
export type CategoryNode = Category & {
  id: string;
  children: (Subcategory & { id: string })[];
};

// Public (anon) read, server only, memoized per request. Unlike getCategories (the nav), a failure throws:
// a listing cannot tell a missing category from a database that is down.
export const getCategoryTree = cache(async (): Promise<CategoryNode[]> => {
  await io();
  const { data, error } = await getClient()
    .from("categories")
    .select("id, slug, name, icon, accent, parent_id")
    .order("position")
    .order("name")
    .overrideTypes<CategoryRow[], { merge: false }>();
  if (error) throw error;
  return buildCategoryTree(data);
});

// Public (anon) read, server only. Memoized so the layout and the page share one query per request.
// io() keeps the query out of prerendering, so the build needs neither the database nor its env vars.
// A failure returns an empty list: the nav loses its categories but no route goes down.
export const getCategories = cache(async (): Promise<Category[]> => {
  await io();
  try {
    const { data, error } = await getClient()
      .from("categories")
      .select("slug, name, icon, accent")
      .is("parent_id", null)
      .order("position")
      .order("name");
    if (error) throw error;
    return data;
  } catch (error) {
    console.error("Could not load categories", error);
    return [];
  }
});
