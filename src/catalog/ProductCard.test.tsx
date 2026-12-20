import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ProductCard } from "./ProductCard";
import type { Product } from "./product";

const product: Product = {
  code: "A-100",
  name: "Cuaderno tapa dura",
  href: "/productos/a-100",
  category: {
    slug: "cuadernos",
    name: "Cuadernos",
    icon: "tag",
    accent: "sky",
  },
  price: 2450,
  minQuantity: 20,
  step: 20,
};

const text = (container: HTMLElement) =>
  (container.textContent ?? "").replace(/\s/g, " ");

test("without a price it hides pricing and has no login link", () => {
  const { container } = render(
    <ProductCard product={{ ...product, price: undefined }} />,
  );

  expect(text(container)).not.toContain("2.450");
  screen.getByText("Precio para clientes");
  expect(screen.queryByText(/Ingresá/)).toBeNull();
  expect(screen.getAllByRole("link")).toHaveLength(1);
});

test("with a price it shows the price, without an IVA line", async () => {
  const { container } = render(<ProductCard product={product} />);

  expect(text(container)).toContain("$ 2.450");
  // Zero cents are left out on the card.
  expect(text(container)).not.toContain(",00");
  // IVA shows only in the totals (product page and order).
  expect(text(container)).not.toContain("IVA");
  await screen.findByRole("button", {
    name: "Agregá al carrito: Cuaderno tapa dura",
  });
});

test("a visitor sees the discount without amounts", () => {
  const { container } = render(
    <ProductCard
      product={{ ...product, price: undefined, discountPercent: 18 }}
    />,
  );

  screen.getByText("-18%");
  expect(text(container)).not.toContain("$");
});

test("an approved client sees the discount, the old price struck through and the sale price", () => {
  const { container } = render(
    <ProductCard
      product={{ ...product, salePrice: 1990, discountPercent: 18 }}
    />,
  );

  screen.getByText("-18%");
  expect(text(container.querySelector("del")!)).toContain("$ 2.450");
  expect(text(container)).toContain("Precio de oferta: $ 1.990");
  expect(text(container)).not.toContain("IVA");
});

test("a product on sale shows its discount by the price instead of OFERTA", () => {
  render(
    <ProductCard
      product={{
        ...product,
        salePrice: 1990,
        discountPercent: 18,
        badge: "oferta",
      }}
    />,
  );

  screen.getByText("-18%");
  screen.getByText("18% de descuento");
  expect(screen.queryByText("OFERTA")).toBeNull();
});

test("a new product keeps its NUEVO badge", () => {
  render(<ProductCard product={{ ...product, badge: "nuevo" }} />);

  screen.getByText("NUEVO");
});

test("the percentage shows as received, not recomputed from the prices", () => {
  render(
    <ProductCard
      product={{ ...product, salePrice: 1990, discountPercent: 50 }}
    />,
  );

  screen.getByText("-50%");
});

test("a sale under 1% has no percentage but still charges the sale price", () => {
  const { container } = render(
    <ProductCard product={{ ...product, price: 1000, salePrice: 995 }} />,
  );

  expect(screen.queryByText(/^-\d+%$/)).toBeNull();
  expect(text(container.querySelector("del")!)).toContain("$ 1.000");
  expect(text(container)).toContain("$ 995");
});

test("a product not on sale shows neither a discount nor an old price", () => {
  const { container } = render(<ProductCard product={product} />);

  expect(screen.queryByText(/^-\d+%$/)).toBeNull();
  expect(container.querySelector("del")).toBeNull();
});

test("the card does not show the internal code", () => {
  const { container } = render(<ProductCard product={product} />);

  expect(text(container)).not.toContain("A-100");
});

test("a product with variants links to its page to choose one", () => {
  render(<ProductCard product={{ ...product, hasVariants: true }} />);

  const link = screen.getByRole("link", {
    name: "Elegí una variante: Cuaderno tapa dura",
  });
  expect(link.getAttribute("href")).toBe("/productos/a-100");
});

test("a sold out product has a disabled Agotado button", () => {
  render(<ProductCard product={{ ...product, soldOut: true }} />);

  const button = screen.getByRole("button", { name: "Agotado" });
  expect((button as HTMLButtonElement).disabled).toBe(true);
});
