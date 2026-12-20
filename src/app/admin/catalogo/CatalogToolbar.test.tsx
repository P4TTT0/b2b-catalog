import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { CatalogLoadingProvider } from "./CatalogLoading";
import { CatalogToolbar } from "./CatalogToolbar";
import type { CatalogQuery } from "./catalogQuery";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const categories: { slug: string; name: string; depth: 0 | 1 }[] = [
  { slug: "escritura", name: "Escritura", depth: 0 },
  { slug: "biromes", name: "Biromes", depth: 1 },
];

function renderToolbar(over: Partial<CatalogQuery> = {}) {
  const query: CatalogQuery = {
    unlisted: false,
    page: 3,
    pageSize: 5,
    preferredPageSize: 5,
    ...over,
  };
  return render(
    <CatalogLoadingProvider>
      <CatalogToolbar query={query} categories={categories} />
    </CatalogLoadingProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  replace.mockReset();
});
afterEach(() => vi.useRealTimers());

test("the search applies after a pause in typing, keeps the filter and starts at page 1", () => {
  renderToolbar({ filter: "agotados" });

  const search = screen.getByRole("searchbox", {
    name: "Buscar por código o nombre",
  });
  fireEvent.change(search, { target: { value: "bir" } });
  fireEvent.change(search, { target: { value: "birome" } });
  act(() => vi.advanceTimersByTime(200));
  expect(replace).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(150));

  expect(replace).toHaveBeenCalledTimes(1);
  expect(replace).toHaveBeenCalledWith(
    "/admin/catalogo?q=birome&filtro=agotados",
    {
      scroll: false,
    },
  );
});

const filter = () => screen.getByRole("button", { name: /^Categoría:/ });

test("the category applies at once", () => {
  renderToolbar({ q: "birome" });

  fireEvent.click(filter());
  fireEvent.click(screen.getByRole("option", { name: /Todo Escritura/ }));

  expect(replace).toHaveBeenCalledWith(
    "/admin/catalogo?q=birome&categoria=escritura",
    { scroll: false },
  );
});

test("it looks and searches like the picker of the product form, with a choice for every category", () => {
  renderToolbar();

  expect(filter().textContent).toBe("Todas las categorías");
  fireEvent.click(filter());
  expect(
    screen.getAllByRole("option").map((option) => option.textContent),
  ).toEqual([
    "Todas las categorías",
    "Todo Escrituracon subcategorías",
    "Biromesen Escritura",
  ]);
  fireEvent.change(screen.getByPlaceholderText("Buscar categoría…"), {
    target: { value: "BIROM" },
  });
  expect(screen.getAllByRole("option")).toHaveLength(1);
});

test("Todas las categorías clears the filter and the current choice is shown", () => {
  renderToolbar({ category: "biromes", q: "x" });

  expect(filter().textContent).toBe("Escritura › Biromes");
  fireEvent.click(filter());
  fireEvent.click(screen.getByRole("option", { name: "Todas las categorías" }));

  expect(replace).toHaveBeenCalledWith("/admin/catalogo?q=x", {
    scroll: false,
  });
});
