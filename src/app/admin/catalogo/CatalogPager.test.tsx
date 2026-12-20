import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { CatalogPager } from "./CatalogPager";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const query = {
  unlisted: false,
  page: 3,
  pageSize: 5,
  preferredPageSize: 5,
  q: "bic",
};

function size(name: string) {
  return within(
    screen.getByRole("navigation", { name: "Filas por página" }),
  ).getByRole("link", { name });
}

test("each size links to the same view on its first page, and the default stays out of the address", () => {
  render(<CatalogPager query={query} pages={5} />);

  expect(size("10 por página").getAttribute("href")).toBe(
    "/admin/catalogo?q=bic&por-pagina=10",
  );
  expect(size("100 por página").getAttribute("href")).toBe(
    "/admin/catalogo?q=bic&por-pagina=100",
  );
  expect(size("5 por página").getAttribute("href")).toBe(
    "/admin/catalogo?q=bic",
  );
  expect(size("5 por página").getAttribute("aria-current")).toBe("true");
});

test("the page links keep the chosen size, and a single page shows no page links", () => {
  const { rerender } = render(
    <CatalogPager query={{ ...query, pageSize: 30 }} pages={5} />,
  );
  expect(
    screen.getByRole("link", { name: "Página 4" }).getAttribute("href"),
  ).toBe("/admin/catalogo?q=bic&por-pagina=30&pagina=4");

  rerender(<CatalogPager query={{ ...query, page: 1 }} pages={1} />);
  expect(screen.queryByRole("navigation", { name: "Páginas" })).toBeNull();
  expect(
    screen.getByRole("navigation", { name: "Filas por página" }),
  ).toBeTruthy();
});

test("choosing a size remembers it in the table's cookie", () => {
  const writes: string[] = [];
  vi.spyOn(document, "cookie", "set").mockImplementation((value) => {
    writes.push(value);
  });
  render(<CatalogPager query={query} pages={5} />);

  fireEvent.click(size("30 por página"));

  expect(writes).toEqual([
    "datatable-catalog-per-page=30; path=/admin; max-age=31536000; samesite=lax",
  ]);
});
