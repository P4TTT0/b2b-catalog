"use client";

import { createContext, use, useContext, type ReactNode } from "react";

import type { CartSnapshot } from "./cart";
import { cartLineKey } from "./cartLineKey";

// The cart's lines, read once per request by the site layout and shared with every product card on the page, so a
// card shows what the cart holds without each listing passing it down. It travels as a promise: the layout does not
// wait for the cart, and only a card that needs it suspends. A cart action revalidates the layout and a new one arrives.
const CartSnapshotContext = createContext<Promise<CartSnapshot>>(
  Promise.resolve({}),
);

export function CartSnapshotProvider({
  snapshot,
  children,
}: {
  snapshot: Promise<CartSnapshot>;
  children: ReactNode;
}) {
  return <CartSnapshotContext value={snapshot}>{children}</CartSnapshotContext>;
}

// The line of a product, or of one of its variants, in the cart, if any. Suspends until the snapshot arrives.
export function useCartLine(code: string, variant: string | null = null) {
  return use(useContext(CartSnapshotContext))[cartLineKey(code, variant)];
}
