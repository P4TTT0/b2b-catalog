import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ProductGallery } from "./ProductGallery";
import type { ProductDetail } from "./products";

const product = {
  code: "00850",
  name: "Carpeta N°3 con anillos",
  href: "/productos/00850",
  category: { slug: "escolar", name: "Escolar", icon: "tag", accent: "sky" },
  minQuantity: 6,
  step: 6,
  imageUrls: [
    "https://img.test/a.jpg",
    "https://img.test/b.jpg",
    "https://img.test/c.jpg",
  ],
  variants: [],
  hasVariants: false,
} as ProductDetail;

test("next and previous move through the photos and wrap around", () => {
  render(<ProductGallery product={product} />);

  screen.getByText("1/3");
  fireEvent.click(screen.getByRole("button", { name: "Foto siguiente" }));
  screen.getByText("2/3");
  fireEvent.click(screen.getByRole("button", { name: "Foto anterior" }));
  fireEvent.click(screen.getByRole("button", { name: "Foto anterior" }));
  screen.getByText("3/3");
});

test("a thumbnail shows its photo and is marked as the current one", () => {
  render(<ProductGallery product={product} />);

  fireEvent.click(screen.getByRole("button", { name: "Ver foto 3" }));
  screen.getByText("3/3");
  expect(
    screen
      .getByRole("button", { name: "Ver foto 3" })
      .getAttribute("aria-current"),
  ).toBe("true");
  expect(
    screen
      .getByRole("button", { name: "Ver foto 1" })
      .getAttribute("aria-current"),
  ).toBeNull();
});

test("a single photo has no counter, arrows or thumbnails", () => {
  render(
    <ProductGallery
      product={{ ...product, imageUrls: ["https://img.test/a.jpg"] }}
    />,
  );

  expect(screen.queryByText(/\d\/\d/)).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

test("a product without photos has no counter or buttons", () => {
  render(<ProductGallery product={{ ...product, imageUrls: [] }} />);

  expect(screen.queryByText(/\d\/\d/)).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});
