import type { ReactNode } from "react";

import { getViewer } from "@/auth/viewer";
import { getCategories } from "@/catalog/categories";
import { getCartSnapshot } from "@/orders/cart";
import { CartSnapshotProvider } from "@/orders/CartSnapshot";

import { Footer } from "./Footer";
import { Header } from "./Header";

// The store chrome. Shared by the (site) layout and the root 404, which Next.js renders outside that layout.
export function SiteShell({ children }: { children: ReactNode }) {
  // Not awaited: the shell prerenders and the nav fills in at request time.
  const categories = getCategories();
  const viewer = getViewer();
  // One query per layout render, only for approved clients; it keeps the product cards free of cart props.
  const cart = getCartSnapshot();

  return (
    <>
      <Header categories={categories} viewer={viewer} />
      {/* A flex column so a short page can center itself: my-auto plus pt-24, mirroring this pb-24. */}
      <div className="flex flex-1 flex-col pb-24">
        <CartSnapshotProvider snapshot={cart}>{children}</CartSnapshotProvider>
      </div>
      <Footer viewer={viewer} />
    </>
  );
}
