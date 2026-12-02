import type { Category, CategoryNode, Subcategory } from "./categories";

// Pure helpers, kept apart from categories.ts so client components can import them without its server-only client.

export type CategoryRow = Category & { id: string; parent_id: string | null };

// Rows arrive ordered by position, so parents and children keep that order.
export function buildCategoryTree(rows: CategoryRow[]): CategoryNode[] {
  return rows
    .filter((row) => row.parent_id === null)
    .map(({ id, slug, name, icon, accent }) => ({
      id,
      slug,
      name,
      icon,
      accent,
      children: rows
        .filter((child) => child.parent_id === id)
        .map(({ id, slug, name }) => ({ id, slug, name })),
    }));
}

// What a product embeds from the database: its category and, when that is a subcategory, the top-level one above it.
export const PRODUCT_CATEGORY_EMBED =
  "category:categories!products_category_id_fkey(slug, name, icon, accent, parent:parent_id(slug, name, icon, accent))";

export type ProductCategory = Category & { parent: Category | null };

// Every product surface shows the top-level category; the subcategory is only for the product page.
export function resolveCategory({ parent, ...own }: ProductCategory): {
  category: Category;
  subcategory?: Subcategory;
} {
  return parent
    ? { category: parent, subcategory: { slug: own.slug, name: own.name } }
    : { category: own };
}

// A slug is a top-level category or a subcategory of one (slugs are unique). `ids` are the categories whose
// products belong to it: a category includes its subcategories' products, a subcategory only its own.
export function scopeOf(tree: CategoryNode[], slug: string) {
  for (const category of tree) {
    if (category.slug === slug) {
      return {
        category,
        subcategory: undefined,
        ids: [category.id, ...category.children.map((child) => child.id)],
      };
    }
    const subcategory = category.children.find((child) => child.slug === slug);
    if (subcategory) return { category, subcategory, ids: [subcategory.id] };
  }
  return undefined;
}
