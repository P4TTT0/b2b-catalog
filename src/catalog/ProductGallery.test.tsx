import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, expect, test } from "vitest";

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

// jsdom does not implement modal dialogs: the stubs set and remove the open attribute and fire the close event.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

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

test("the photo opens the viewer on the shown photo and closing returns to the gallery", () => {
  render(<ProductGallery product={product} />);

  fireEvent.click(screen.getByRole("button", { name: "Ver foto 2" }));
  const open = screen.getByRole("button", { name: "Ampliar foto" });
  fireEvent.click(open);
  const viewer = screen.getByRole("dialog", { name: product.name });
  within(viewer).getByText("2/3");
  fireEvent.click(
    within(viewer).getByRole("button", { name: "Foto siguiente" }),
  );
  fireEvent.click(within(viewer).getByRole("button", { name: "Cerrar" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  screen.getByText("3/3");
  expect(document.activeElement).toBe(open);
});

test("many photos keep the counter and leave out the dots, which would not fit a phone", () => {
  const photos = (count: number) => ({
    ...product,
    imageUrls: Array.from(
      { length: count },
      (_, index) => `https://img.test/${index}.jpg`,
    ),
  });
  const { rerender } = render(<ProductGallery product={photos(12)} />);
  screen.getByTestId("photo-dots");

  rerender(<ProductGallery product={photos(13)} />);
  screen.getByText("1/13");
  expect(screen.queryByTestId("photo-dots")).toBeNull();
});

test("a single photo has no counter, arrows or thumbnails", () => {
  render(
    <ProductGallery
      product={{ ...product, imageUrls: ["https://img.test/a.jpg"] }}
    />,
  );

  expect(screen.queryByText(/\d\/\d/)).toBeNull();
  expect(screen.getAllByRole("button")).toEqual([
    screen.getByRole("button", { name: "Ampliar foto" }),
  ]);
});

test("a product without photos has no counter or buttons", () => {
  render(<ProductGallery product={{ ...product, imageUrls: [] }} />);

  expect(screen.queryByText(/\d\/\d/)).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});
