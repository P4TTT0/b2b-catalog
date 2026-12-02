import { describe, expect, it } from "vitest";

import {
  buildCategoryTree,
  resolveCategory,
  scopeOf,
  type CategoryRow,
} from "./categoryTree";

const rows: CategoryRow[] = [
  {
    id: "1",
    slug: "escolar",
    name: "Escolar",
    icon: "tag",
    accent: "sky",
    parent_id: null,
  },
  {
    id: "2",
    slug: "arte",
    name: "Arte",
    icon: "tag",
    accent: "sky",
    parent_id: null,
  },
  {
    id: "3",
    slug: "mochilas",
    name: "Mochilas",
    icon: "tag",
    accent: "sky",
    parent_id: "1",
  },
  {
    id: "4",
    slug: "cartucheras",
    name: "Cartucheras",
    icon: "tag",
    accent: "sky",
    parent_id: "1",
  },
];
const tree = buildCategoryTree(rows);

describe("buildCategoryTree", () => {
  it("nests subcategories under their parent, in order", () => {
    expect(tree.map((c) => [c.slug, c.children.map((s) => s.slug)])).toEqual([
      ["escolar", ["mochilas", "cartucheras"]],
      ["arte", []],
    ]);
  });
});

describe("resolveCategory", () => {
  const top = {
    slug: "escolar",
    name: "Escolar",
    icon: "backpack",
    accent: "yellow",
  } as const;

  it("keeps a top-level category as it is, without a subcategory", () => {
    expect(resolveCategory({ ...top, parent: null })).toEqual({
      category: top,
    });
  });

  it("answers with the parent for a subcategory, and names the subcategory apart", () => {
    const own = {
      slug: "mochilas",
      name: "Mochilas",
      icon: "tag",
      accent: "sky",
    } as const;
    expect(resolveCategory({ ...own, parent: top })).toEqual({
      category: top,
      subcategory: { slug: "mochilas", name: "Mochilas" },
    });
  });
});

describe("scopeOf", () => {
  it("includes the subcategories' products in a category", () => {
    expect(scopeOf(tree, "escolar")).toMatchObject({
      category: { slug: "escolar" },
      subcategory: undefined,
      ids: ["1", "3", "4"],
    });
  });

  it("limits a subcategory to its own products and names its parent", () => {
    expect(scopeOf(tree, "mochilas")).toMatchObject({
      category: { slug: "escolar" },
      subcategory: { slug: "mochilas" },
      ids: ["3"],
    });
  });

  it("is undefined for an unknown slug", () => {
    expect(scopeOf(tree, "nada")).toBeUndefined();
  });
});
