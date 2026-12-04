import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { ProductDetail } from "./ProductDetail";
import type { ProductDetail as Detail } from "./products";

const text = (element: Element) =>
  (element.textContent ?? "").replace(/\s/g, " ");

const product: Detail = {
  code: "00850",
  name: "Carpeta N°3 con anillos",
  href: "/productos/00850",
  category: { slug: "escolar", name: "Escolar", icon: "tag", accent: "sky" },
  minQuantity: 6,
  step: 6,
  imageUrls: [],
  variants: [
    { name: "Rojo", soldOut: false },
    { name: "Verde", soldOut: true },
  ],
  hasVariants: true,
};

test("without a price it lists the variants and offers login", () => {
  render(<ProductDetail product={product} related={[]} />);

  screen.getByRole("heading", { level: 1, name: "Carpeta N°3 con anillos" });
  const variants = screen.getByRole("region", { name: "Variantes" });
  expect(
    within(variants)
      .getAllByRole("listitem")
      .map((pill) => pill.textContent),
  ).toEqual(["Rojo", "Verde, agotado"]);
  screen.getByText("Se vende de a 6 unidades.");
  expect(
    screen
      .getByRole("link", { name: "Ingresá para ver el precio" })
      .getAttribute("href"),
  ).toBe("/ingresar?next=%2Fproductos%2F00850");
  expect(screen.queryByRole("group", { name: "Cantidad" })).toBeNull();
  expect(screen.queryByText(/\$/)).toBeNull();
});

test("the subcategory shows after the category in the trail", () => {
  render(
    <ProductDetail
      product={{
        ...product,
        subcategory: { slug: "mochilas", name: "Mochilas" },
      }}
      related={[]}
    />,
  );

  const trail = within(
    screen.getByRole("navigation", { name: /migas|Ubicación/i }),
  );
  expect(
    trail.getByRole("link", { name: "Mochilas" }).getAttribute("href"),
  ).toBe("/categorias/mochilas");
});

test("the product code is never shown", () => {
  const { container } = render(
    <ProductDetail product={{ ...product, price: 3600 }} related={[]} />,
  );

  expect(text(container)).not.toContain("00850");
  expect(text(container)).not.toContain("Cód.");
});

test("with a price, quantity moves by the step, never below the minimum, and says the rule", () => {
  render(
    <ProductDetail
      product={{
        ...product,
        variants: [],
        hasVariants: false,
        minQuantity: 20,
        step: 10,
        price: 3600,
      }}
      related={[]}
    />,
  );

  const less = screen.getByRole("button", { name: "Restar 10" });
  expect((less as HTMLButtonElement).disabled).toBe(true);

  fireEvent.click(screen.getByRole("button", { name: "Sumar 10" }));
  expect((less as HTMLButtonElement).disabled).toBe(false);
  screen.getByRole("button", {
    name: "Agregá al carrito: Carpeta N°3 con anillos",
  });
  screen.getByText("Mínimo 20 unidades, de a 10.");
});

test("the total opens to the subtotal and the IVA for the quantity", () => {
  render(<ProductDetail product={{ ...product, price: 3600 }} related={[]} />);

  const total = screen.getByRole("button", { name: /Total con IVA/ });
  expect(total.getAttribute("aria-expanded")).toBe("false");
  expect(text(total)).toContain("$ 26.136,00");

  fireEvent.click(total);
  expect(total.getAttribute("aria-expanded")).toBe("true");
  expect(text(screen.getByText("Subtotal sin IVA").nextElementSibling!)).toBe(
    "$ 21.600,00",
  );
  expect(text(screen.getByText("IVA 21%").nextElementSibling!)).toBe(
    "$ 4.536,00",
  );
});

test("on sale, the price and the total use the sale price", () => {
  const { container } = render(
    <ProductDetail
      product={{
        ...product,
        price: 3600,
        salePrice: 3000,
        discountPercent: 16,
      }}
      related={[]}
    />,
  );

  screen.getByText("-16%");
  expect(text(container.querySelector("del")!)).toContain("$ 3.600");
  expect(text(container)).toContain("Precio de oferta: $ 3.000");
  expect(text(container)).not.toContain("Con IVA 21%");
  expect(text(screen.getByRole("button", { name: /Total con IVA/ }))).toContain(
    "$ 21.780,00",
  );

  fireEvent.click(screen.getByRole("button", { name: "Sumar 6" }));
  expect(text(screen.getByRole("button", { name: /Total con IVA/ }))).toContain(
    "$ 43.560,00",
  );
});

test("a visitor sees the discount without amounts", () => {
  const { container } = render(
    <ProductDetail
      product={{ ...product, discountPercent: 16 }}
      related={[]}
    />,
  );

  screen.getByText("-16%");
  expect(text(container)).not.toContain("$");
});

test("a sale under 1% has no percentage but still charges the sale price", () => {
  const { container } = render(
    <ProductDetail
      product={{ ...product, price: 1000, salePrice: 995 }}
      related={[]}
    />,
  );

  expect(screen.queryByText(/^-\d+%$/)).toBeNull();
  expect(text(container)).toContain("Precio de oferta: $ 995V");
  expect(text(screen.getByRole("button", { name: /Total con IVA/ }))).toContain(
    "$ 7.223,70",
  );
});

test("a product not on sale keeps its price and shows no discount", () => {
  const { container } = render(
    <ProductDetail product={{ ...product, price: 3600 }} related={[]} />,
  );

  expect(screen.queryByText(/^-\d+%$/)).toBeNull();
  expect(container.querySelector("del")).toBeNull();
  // A unit price drops ",00", like the cards; the totals keep it.
  expect(text(container)).toContain("$ 3.600V");
  expect(text(container)).not.toContain("IVA 21%: ");
});

const threeColors: Detail = {
  ...product,
  price: 3600,
  variants: [
    { name: "Rojo", soldOut: false },
    { name: "Azul", soldOut: false },
    { name: "Verde", soldOut: true },
  ],
};

const quantityOf = (variant: string) =>
  text(screen.getByRole("group", { name: `Cantidad de ${variant}` }));

test("a sold out variant reads as agotado, explains it in a hint and takes no quantity", async () => {
  render(<ProductDetail product={threeColors} related={[]} />);

  expect(screen.queryByRole("group", { name: "Cantidad de Verde" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Verde, agotado" }));
  expect((await screen.findByRole("tooltip")).textContent).toBe("Agotado");
  // The first variant in stock starts at the minimum, the rest at zero.
  expect(quantityOf("Rojo")).toContain("6");
  expect(quantityOf("Azul")).toContain("0");
});

test("each variant takes its own quantity and the total adds them up", () => {
  render(<ProductDetail product={threeColors} related={[]} />);
  const azul = within(screen.getByRole("group", { name: "Cantidad de Azul" }));

  fireEvent.click(azul.getByRole("button", { name: "Sumar 6" }));
  expect(quantityOf("Azul")).toContain("6");
  // 12 units at $ 3.600 plus IVA.
  expect(text(screen.getByRole("button", { name: /Total con IVA/ }))).toContain(
    "$ 52.272,00",
  );
});

test("a variant jumps from zero to the minimum and back", () => {
  render(
    <ProductDetail
      product={{ ...threeColors, minQuantity: 20, step: 10 }}
      related={[]}
    />,
  );
  const azul = within(screen.getByRole("group", { name: "Cantidad de Azul" }));

  fireEvent.click(azul.getByRole("button", { name: "Sumar 10" }));
  expect(quantityOf("Azul")).toContain("20");
  fireEvent.click(azul.getByRole("button", { name: "Restar 10" }));
  expect(quantityOf("Azul")).toContain("0");
});

test("with every quantity at zero, the add button is disabled", () => {
  render(<ProductDetail product={threeColors} related={[]} />);

  fireEvent.click(
    within(screen.getByRole("group", { name: "Cantidad de Rojo" })).getByRole(
      "button",
      { name: "Restar 6" },
    ),
  );
  expect(
    (
      screen.getByRole("button", {
        name: "Agregá al carrito: Carpeta N°3 con anillos",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});

test("a sold out product has a disabled Agotado button and no quantity", () => {
  render(
    <ProductDetail
      product={{ ...product, price: 3600, soldOut: true }}
      related={[]}
    />,
  );

  const button = screen.getByRole("button", { name: "Agotado" });
  expect((button as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByRole("group", { name: "Cantidad" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Total con IVA/ })).toBeNull();
});
