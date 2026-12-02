// Pure helpers, kept apart from adminCategories.ts so client components can import them without its server-only client.
import type { AdminCategoryNode } from "./adminCategories";

// A category a product can be filed under: a top-level one, or a subcategory with the name of its parent.
export type CategoryChoice = {
  id: string;
  name: string;
  parent: string | null;
};

// Each top-level category followed by its subcategories, in display order.
export function categoryChoices(tree: AdminCategoryNode[]): CategoryChoice[] {
  return tree.flatMap((top) => [
    { id: top.id, name: top.name, parent: null },
    ...top.children.map((child) => ({
      id: child.id,
      name: child.name,
      parent: top.name,
    })),
  ]);
}

// "Escritura › Bolígrafos" for a subcategory, the name alone for a top-level one.
export function categoryPath(choice: CategoryChoice) {
  return choice.parent ? `${choice.parent} › ${choice.name}` : choice.name;
}
