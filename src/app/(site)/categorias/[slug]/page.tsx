import type { Metadata } from "next";

import { getCategoryTree } from "@/catalog/categories";
import { scopeOf } from "@/catalog/categoryTree";
import { ListingPage } from "@/catalog/ListingPage";
import { searchRobots } from "@/catalog/seo";

// Waits for the server on purpose, so the previous results stay on screen (see ../layout.tsx). Opts out of Next's
// instant navigation warnings, not of any behavior.
export const instant = false;

// Filters, order and page share the category's canonical. An unknown slug gets none: the page answers not found.
export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/categorias/[slug]">): Promise<Metadata> {
  const [{ slug }, { q }, tree] = await Promise.all([
    params,
    searchParams,
    getCategoryTree(),
  ]);
  const scope = scopeOf(tree, slug);
  if (!scope) return {};
  const name = (scope.subcategory ?? scope.category).name;
  return {
    title: name,
    description: `${name} por mayor para comercios, en Distribuidora Lionel. Registrá tu comercio para ver los precios y hacer pedidos.`,
    alternates: { canonical: `/categorias/${slug}` },
    robots: searchRobots(q),
  };
}

export default function CategoryPage({
  params,
  searchParams,
}: PageProps<"/categorias/[slug]">) {
  return <ListingPage params={params} searchParams={searchParams} />;
}
