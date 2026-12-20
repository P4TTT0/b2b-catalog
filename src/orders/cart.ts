import { io } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";
import type { CategoryIconKey } from "@/catalog/categoryStyle";
import {
  PRODUCT_CATEGORY_EMBED,
  resolveCategory,
  type ProductCategory,
} from "@/catalog/categoryTree";
import { byPosition, imageUrl } from "@/catalog/products";

import { cartLineKey } from "./cartLineKey";

export type CartLine = {
  id: string;
  code: string;
  name: string;
  href: string;
  // The product's first photo, the one its card shows; without one the line shows its category's icon.
  imageUrl?: string;
  // Of the product's top-level category.
  categoryIcon: CategoryIconKey;
  variant?: string;
  quantity: number;
  minQuantity: number;
  step: number;
  // The current price, the sale price when there is one: the cart keeps no prices of its own.
  unitPrice: number;
  soldOut: boolean;
};

type CartRow = {
  id: string;
  quantity: number;
  product: {
    code: string;
    name: string;
    min_quantity: number;
    step: number;
    is_sold_out: boolean;
    category: ProductCategory;
    product_images: { path: string; position: number }[];
    product_prices: { price: number; active_sale_price: number | null } | null;
  } | null;
  variant: { name: string; is_sold_out: boolean } | null;
};

// How many lines (products, each variant on its own) the approved client's cart has, for the header badge.
// The inner join on products leaves out lines whose product was deactivated, as getCart does.
// A failure counts as none: the badge must never take the header down.
export async function getCartCount(): Promise<number> {
  await io();
  try {
    const supabase = await createSessionClient();
    const { count, error } = await supabase
      .from("cart_items")
      .select("id, products!inner(id)", { count: "exact", head: true });
    if (error) throw error;
    return count ?? 0;
  } catch (error) {
    const { code, status } = error as { code?: string; status?: number };
    console.error("Could not count the cart", { code, status });
    return 0;
  }
}

// The cart's line and quantity by product and variant (cartLineKey): the card's counter and the product page's "en tu
// pedido". Empty for anyone but an approved client, and on a failure: the cards then offer "Agregá" and the cart itself
// still has the truth.
export type CartSnapshot = Record<string, { lineId: string; quantity: number }>;

export async function getCartSnapshot(): Promise<CartSnapshot> {
  const viewer = await getViewer();
  if (viewer.kind !== "user" || viewer.client?.status !== "approved") return {};
  try {
    const supabase = await createSessionClient();
    const { data, error } = await supabase
      .from("cart_items")
      .select(
        "id, quantity, product:products!inner(code), variant:variants(name)",
      )
      .overrideTypes<
        {
          id: string;
          quantity: number;
          product: { code: string };
          variant: { name: string } | null;
        }[],
        { merge: false }
      >();
    if (error) throw error;
    return Object.fromEntries(
      data.map(({ id, quantity, product, variant }) => [
        cartLineKey(product.code, variant?.name ?? null),
        { lineId: id, quantity },
      ]),
    );
  } catch (error) {
    const { code, status } = error as { code?: string; status?: number };
    console.error("Could not read the cart", { code, status });
    return {};
  }
}

// Server only, for an approved client: RLS returns only their own lines, with prices.
// A product deactivated after it was added reads as null through RLS and is left out until it comes back.
export async function getCart(): Promise<CartLine[]> {
  await io();
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("cart_items")
    .select(
      `id, quantity, product:products(code, name:shown_name, min_quantity, step, is_sold_out, ${PRODUCT_CATEGORY_EMBED}, product_images(path, position), product_prices(price, active_sale_price)), variant:variants(name, is_sold_out)`,
    )
    .order("created_at")
    .overrideTypes<CartRow[], { merge: false }>();
  if (error) throw error;

  return data.flatMap(({ id, quantity, product, variant }) => {
    const prices = product?.product_prices;
    if (!product || !prices) return [];
    const photo = byPosition(product.product_images)[0];
    return [
      {
        id,
        code: product.code,
        name: product.name,
        href: `/productos/${product.code.toLowerCase()}`,
        imageUrl: photo && imageUrl(photo.path),
        categoryIcon: resolveCategory(product.category).category.icon,
        variant: variant?.name,
        quantity,
        minQuantity: product.min_quantity,
        step: product.step,
        unitPrice: prices.active_sale_price ?? prices.price,
        soldOut: variant ? variant.is_sold_out : product.is_sold_out,
      },
    ];
  });
}
