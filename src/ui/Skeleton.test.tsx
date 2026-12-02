import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";

import { CategoryListingSkeleton } from "@/catalog/CategoryListing";
import { ProductDetailSkeleton } from "@/catalog/ProductDetail";
import { ProductRailSkeleton } from "@/catalog/ProductRail";
import { CartViewSkeleton } from "@/orders/CartView";

const skeletons: [string, ReactNode, string][] = [
  [
    "listing",
    <CategoryListingSkeleton key="listing" label="Cargando el catálogo…" />,
    "Cargando el catálogo…",
  ],
  ["product", <ProductDetailSkeleton key="product" />, "Cargando el producto…"],
  ["order", <CartViewSkeleton key="order" />, "Cargando tu pedido…"],
  [
    "rail",
    <ProductRailSkeleton key="rail" label="Cargando las novedades…" />,
    "Cargando las novedades…",
  ],
];

test.each(skeletons)(
  "the %s skeleton tells screen readers it is loading, once and nothing else",
  (_, skeleton, label) => {
    const { container } = render(skeleton);

    expect(screen.getByRole("status").textContent).toBe(label);
    expect(container.textContent).toBe(label);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.queryAllByRole("separator")).toHaveLength(0);
  },
);
