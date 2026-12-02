"use client";

import { ListPanel } from "@/ui/ListPanel";

import type { AdminCategoryNode } from "./adminCategories";
import { CategoryTree } from "./CategoryTree";
import { plural } from "./plural";

// The categories of the shop and their subcategories, in one list.
export function CategoriesBoard({ tree }: { tree: AdminCategoryNode[] }) {
  const subcategories = tree.reduce((n, top) => n + top.children.length, 0);

  return (
    <ListPanel
      id="categories-title"
      joinsTabs
      title="Categorías"
      count={`${plural(tree.length, "categoría", "categorías")} · ${plural(subcategories, "subcategoría", "subcategorías")}`}
    >
      <CategoryTree tree={tree} />
    </ListPanel>
  );
}
