import { act, fireEvent, render, screen } from "@testing-library/react";
import { startTransition } from "react";
import { beforeEach, expect, test, vi } from "vitest";

import { CatalogHeader } from "./CatalogHeader";
import type { CatalogTabCounts } from "./catalogTabCounts";
import {
  CatalogBody,
  CatalogLoadingProvider,
  LoadingLink,
} from "./CatalogLoading";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/admin/catalogo",
}));

beforeEach(() => push.mockReset());

function renderHeader(counts?: CatalogTabCounts) {
  return render(
    <CatalogLoadingProvider>
      <CatalogHeader counts={counts} />
    </CatalogLoadingProvider>,
  );
}

test("the tabs mark the current view and navigate without scrolling the page", () => {
  renderHeader();

  expect(
    screen
      .getByRole("link", { name: /^Productos/ })
      .getAttribute("aria-current"),
  ).toBe("page");

  fireEvent.click(screen.getByRole("link", { name: /^Categorías/ }));

  expect(push).toHaveBeenCalledWith("/admin/catalogo/categorias", {
    scroll: false,
  });
});

test("a click that asks for a new tab is left to the browser", () => {
  renderHeader();

  fireEvent.click(screen.getByRole("link", { name: /^Categorías/ }), {
    ctrlKey: true,
  });

  expect(push).not.toHaveBeenCalled();
});

test("a catalog link keeps the scroll and can bring its list panel into view", () => {
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  render(
    <CatalogLoadingProvider>
      <section>
        <LoadingLink href="/admin/catalogo?pagina=2" scrollToPanel>
          2
        </LoadingLink>
      </section>
    </CatalogLoadingProvider>,
  );

  fireEvent.click(screen.getByRole("link", { name: "2" }));

  expect(push).toHaveBeenCalledWith("/admin/catalogo?pagina=2", {
    scroll: false,
  });
  expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
});

test("each tab carries its count and its purpose", () => {
  renderHeader({
    products: 2525,
    unfiled: 0,
    categories: 11,
    subcategories: 103,
  });

  const products = screen.getByRole("link", { name: /Productos/ });
  expect(products.textContent).toContain("2.525");
  expect(products.textContent).toContain("agotados");
  expect(
    screen.getByRole("link", { name: /Categorías/ }).textContent,
  ).toContain("11 · 103");
});

test("the Productos tab flags the products the site hides for lack of a category", () => {
  renderHeader({
    products: 2525,
    unfiled: 1240,
    categories: 11,
    subcategories: 103,
  });

  const products = screen.getByRole("link", { name: /Productos/ });
  expect(products.textContent).toContain("1.240 sin categoría");
  expect(
    screen.getByRole("link", { name: /Categorías/ }).textContent,
  ).not.toContain("sin categoría");
});

test("without unfiled products there is no flag", () => {
  renderHeader({
    products: 2525,
    unfiled: 0,
    categories: 11,
    subcategories: 103,
  });

  expect(
    screen.getByRole("link", { name: /Productos/ }).textContent,
  ).not.toContain("sin categoría");
});

test("a click on the other tab shows its loading shape and marks it active before the view arrives", async () => {
  // Like the router: the navigation is a transition that stays open until the new view arrives.
  let arrive: () => void = () => {};
  push.mockImplementation(() => {
    startTransition(async () => {
      await new Promise<void>((resolve) => (arrive = resolve));
    });
  });
  render(
    <CatalogLoadingProvider>
      <CatalogHeader />
      <CatalogBody>
        <p>Lista de productos</p>
      </CatalogBody>
    </CatalogLoadingProvider>,
  );

  await act(async () =>
    fireEvent.click(screen.getByRole("link", { name: /^Categorías/ })),
  );

  expect(screen.queryByText("Lista de productos")).toBeNull();
  expect(
    screen
      .getByRole("link", { name: /^Categorías/ })
      .getAttribute("aria-current"),
  ).toBe("page");

  await act(async () => arrive());
  screen.getByText("Lista de productos");
});

test("on a phone the tabs drop their icon, so the names fit", () => {
  const { container } = renderHeader();

  for (const icon of container.querySelectorAll("nav a > [aria-hidden]")) {
    expect(icon.classList).toContain("hidden");
    expect(icon.classList).toContain("sm:flex");
  }
});
