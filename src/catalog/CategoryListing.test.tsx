import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Suspense, use, type ComponentProps, useEffect, useState } from "react";
import { beforeEach, expect, test, vi } from "vitest";

import type { CategoryNode } from "./categories";
import { CategoryListing } from "./CategoryListing";
import { ListingNavigation } from "./ListingNavigation";
import type { ListingSort } from "./listingQuery";
import type { Product } from "./product";

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./actions", () => ({ countListing: vi.fn() }));
// The listing is a server component and ListingLink a client one, so its changes reach it serialized, which loses a
// key whose value is undefined. JSON drops it the same way.
vi.mock("./ListingNavigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./ListingNavigation")>();
  return {
    ...actual,
    ListingLink: ({
      changes,
      ...props
    }: ComponentProps<typeof actual.ListingLink>) => (
      <actual.ListingLink
        changes={JSON.parse(JSON.stringify(changes))}
        {...props}
      />
    ),
  };
});

beforeEach(() => router.push.mockReset());

// The listing as the route renders it.
const Page = (props: ComponentProps<typeof CategoryListing>) => (
  <ListingNavigation query={props.query}>
    <CategoryListing {...props} />
  </ListingNavigation>
);

const categories: CategoryNode[] = [
  {
    id: "1",
    slug: "cuadernos",
    name: "Cuadernos",
    icon: "tag",
    accent: "sky",
    children: [{ id: "3", slug: "rayados", name: "Rayados" }],
  },
  {
    id: "2",
    slug: "arte",
    name: "Arte",
    icon: "tag",
    accent: "sky",
    children: [],
  },
];
const [category] = categories;

const products: Product[] = ["CU-0412", "CU-0413"].map((code) => ({
  code,
  name: `Cuaderno ${code}`,
  href: `/productos/${code.toLowerCase()}`,
  category,
  minQuantity: 12,
  step: 12,
}));

const listing = (props: {
  total: number;
  page?: number;
  products?: Product[];
  wholeCatalog?: boolean;
  sub?: boolean;
  sort?: ListingSort;
  offers?: boolean;
  news?: boolean;
  canSeePrices?: boolean;
  q?: string;
}) =>
  render(
    <Page
      category={props.wholeCatalog ? undefined : category}
      subcategory={props.sub ? category.children[0] : undefined}
      categories={categories}
      products={props.products ?? products}
      total={props.total}
      query={{
        slug: props.wholeCatalog
          ? undefined
          : props.sub
            ? "rayados"
            : "cuadernos",
        q: props.q,
        sort: props.sort ?? "nombre",
        offers: props.offers ?? false,
        news: props.news ?? false,
        page: props.page ?? 1,
      }}
      canSeePrices={props.canSeePrices ?? false}
    />,
  );

const panel = () =>
  within(screen.getByRole("complementary", { name: "Filtros" }));
const href = (name: string) =>
  panel().getByRole("link", { name }).getAttribute("href");

test("shows the category, its product count and its products", () => {
  listing({ total: 2 });

  screen.getByRole("heading", { level: 1, name: "Cuadernos" });
  screen.getByText("2 productos");
  expect(screen.getAllByRole("article")).toHaveLength(2);
  expect(
    screen.getByRole("combobox", { name: "Ordenar por" }).textContent,
  ).toBe("Nombre, de la A a la Z");
  expect(screen.queryByRole("navigation", { name: "Páginas" })).toBeNull();
});

test("page links keep the order and the filters, and leave the defaults out of the URL", () => {
  listing({ total: 50, page: 2, offers: true });

  const pages = within(screen.getByRole("navigation", { name: "Páginas" }));
  const pageHref = (name: string) =>
    pages.getByRole("link", { name }).getAttribute("href");

  expect(pageHref("Página 1")).toBe(
    "/categorias/cuadernos?orden=nombre&ofertas=1",
  );
  expect(pageHref("Página 3")).toBe(
    "/categorias/cuadernos?orden=nombre&ofertas=1&pagina=3",
  );
  expect(pageHref("Anterior")).toBe(
    "/categorias/cuadernos?orden=nombre&ofertas=1",
  );
  expect(pageHref("Siguiente")).toBe(
    "/categorias/cuadernos?orden=nombre&ofertas=1&pagina=3",
  );
  expect(
    pages.getByRole("link", { name: "Página 2" }).getAttribute("aria-current"),
  ).toBe("page");
});

const pageRow = () =>
  Array.from(
    within(screen.getByRole("navigation", { name: "Páginas" })).getByRole(
      "list",
    ).children,
    (item) => item.textContent,
  );

test.each([
  [5, ["1", "…", "4", "5", "6", "…", "30"]],
  [1, ["1", "2", "…", "30"]],
  [30, ["1", "…", "29", "30"]],
  // A gap would hide only page 2: the page shows instead.
  [4, ["1", "2", "3", "4", "5", "…", "30"]],
  [27, ["1", "…", "26", "27", "28", "29", "30"]],
])("with 30 pages, page %i links to %j", (page, row) => {
  listing({ total: 720, page });

  expect(pageRow()).toEqual(row);
});

test("with few pages every page shows, with no gaps", () => {
  listing({ total: 120, page: 1 });

  expect(pageRow()).toEqual(["1", "2", "3", "4", "5"]);
});

test("the steps link to the previous and next page in a long page row", () => {
  listing({ total: 720, page: 5 });

  const pages = within(screen.getByRole("navigation", { name: "Páginas" }));
  expect(
    pages.getByRole("link", { name: "Anterior" }).getAttribute("href"),
  ).toBe("/categorias/cuadernos?orden=nombre&pagina=4");
  expect(
    pages.getByRole("link", { name: "Siguiente" }).getAttribute("href"),
  ).toBe("/categorias/cuadernos?orden=nombre&pagina=6");
});

test("an empty category points to the whole catalog", () => {
  listing({ total: 0, products: [] });

  screen.getByText("0 productos");
  screen.getByRole("heading", {
    name: "Todavía no hay productos en esta categoría.",
  });
  expect(
    screen
      .getByRole("link", { name: "mirá todo el catálogo" })
      .getAttribute("href"),
  ).toBe("/categorias");
  expect(screen.queryByRole("combobox")).toBeNull();
});

test("an empty result with a switch on offers to clear the filters", () => {
  listing({ total: 0, products: [], offers: true });

  screen.getByRole("heading", { name: "No hay productos con estos filtros." });
  const empty = within(screen.getByRole("region"));
  expect(
    empty.getByRole("link", { name: "Limpiar filtros" }).getAttribute("href"),
  ).toBe("/categorias?orden=nombre");
});

test("the panel marks the current category and keeps the order", () => {
  listing({ total: 2 });

  expect(href("Todo el catálogo")).toBe("/categorias?orden=nombre");
  expect(href("Arte")).toBe("/categorias/arte?orden=nombre");
  expect(
    panel()
      .getByRole("link", { name: "Cuadernos" })
      .getAttribute("aria-current"),
  ).toBe("page");
  expect(
    panel()
      .getByRole("link", { name: "Todo el catálogo" })
      .getAttribute("aria-current"),
  ).toBeNull();
});

test("a category opens its subcategories in the panel, and only the current one", () => {
  listing({ total: 2 });

  expect(href("Todo Cuadernos")).toBe("/categorias/cuadernos?orden=nombre");
  expect(href("Rayados")).toBe("/categorias/rayados?orden=nombre");
});

test("a subcategory is titled by itself under its parent's trail", () => {
  listing({ total: 2, sub: true });

  screen.getByRole("heading", { level: 1, name: "Rayados" });
  const trail = within(screen.getByRole("navigation", { name: "Ubicación" }));
  expect(
    trail.getByRole("link", { name: "Cuadernos" }).getAttribute("href"),
  ).toBe("/categorias/cuadernos");
  expect(
    trail.getByRole("link", { name: "Catálogo" }).getAttribute("href"),
  ).toBe("/categorias");
  expect(
    panel().getByRole("link", { name: "Rayados" }).getAttribute("aria-current"),
  ).toBe("page");
  // The category it belongs to stays marked as the place we are in.
  expect(
    panel()
      .getByRole("link", { name: "Cuadernos" })
      .getAttribute("aria-current"),
  ).toBe("true");
});

test("the default order, most relevant, stays out of the links", () => {
  listing({ total: 50, sort: "relevantes" });

  expect(
    screen.getByRole("combobox", { name: "Ordenar por" }).textContent,
  ).toBe("Más relevantes");
  expect(href("Arte")).toBe("/categorias/arte");
  const pages = within(screen.getByRole("navigation", { name: "Páginas" }));
  expect(
    pages.getByRole("link", { name: "Página 2" }).getAttribute("href"),
  ).toBe("/categorias/cuadernos?pagina=2");
});

test("the whole catalog lists under Catálogo and pages under /categorias", () => {
  listing({ total: 50, page: 2, wholeCatalog: true });

  screen.getByRole("heading", { level: 1, name: "Catálogo" });
  expect(
    panel()
      .getByRole("link", { name: "Todo el catálogo" })
      .getAttribute("aria-current"),
  ).toBe("page");
  const pages = within(screen.getByRole("navigation", { name: "Páginas" }));
  expect(
    pages.getByRole("link", { name: "Página 3" }).getAttribute("href"),
  ).toBe("/categorias?orden=nombre&pagina=3");
});

test("the switches reflect the URL and flip it, going back to the first page", () => {
  listing({ total: 50, page: 2, offers: true });

  const offers = panel().getByRole("switch", { name: "Solo ofertas" });
  const news = panel().getByRole("switch", { name: "Solo novedades" });
  expect(offers.getAttribute("aria-checked")).toBe("true");
  expect(news.getAttribute("aria-checked")).toBe("false");

  fireEvent.click(offers);
  expect(router.push).toHaveBeenLastCalledWith(
    "/categorias/cuadernos?orden=nombre",
  );
  fireEvent.click(news);
  expect(router.push).toHaveBeenLastCalledWith(
    "/categorias/cuadernos?orden=nombre&ofertas=1&novedades=1",
  );
});

test("each active filter has a chip that removes it", () => {
  listing({ total: 2, sub: true, offers: true, news: true });

  const chip = (name: string) =>
    screen
      .getByRole("link", { name: `Quitar filtro ${name}` })
      .getAttribute("href");
  expect(chip("Cuadernos")).toBe(
    "/categorias?orden=nombre&ofertas=1&novedades=1",
  );
  expect(chip("Rayados")).toBe(
    "/categorias/cuadernos?orden=nombre&ofertas=1&novedades=1",
  );
  expect(chip("Ofertas")).toBe("/categorias/rayados?orden=nombre&novedades=1");
  expect(chip("Novedades")).toBe("/categorias/rayados?orden=nombre&ofertas=1");
});

test("clearing the filters keeps the order", () => {
  listing({ total: 2, offers: true });

  expect(
    screen
      .getAllByRole("link", { name: "Limpiar filtros" })[0]
      .getAttribute("href"),
  ).toBe("/categorias?orden=nombre");
});

test("without filters there are no chips", () => {
  listing({ total: 2, wholeCatalog: true });

  expect(screen.queryByRole("link", { name: "Limpiar filtros" })).toBeNull();
  expect(screen.queryByRole("link", { name: /^Quitar filtro/ })).toBeNull();
});

test("only those who see prices can order by price", () => {
  const { unmount } = listing({ total: 50 });
  const orders = () => {
    fireEvent.click(screen.getByRole("combobox", { name: "Ordenar por" }));
    const shown = within(screen.getByRole("listbox", { name: "Ordenar por" }))
      .getAllByRole("option")
      .map((option) => option.textContent);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    return shown;
  };

  expect(orders()).toEqual([
    "Más relevantes",
    "Más nuevos",
    "Nombre, de la A a la Z",
  ]);
  unmount();

  listing({ total: 50, canSeePrices: true });
  expect(orders()).toContain("Menor precio");
  expect(orders()).toContain("Mayor precio");
});

test("the order list opens on the current order and picking another goes back to the first page", () => {
  listing({ total: 50, page: 2 });

  fireEvent.click(screen.getByRole("combobox", { name: "Ordenar por" }));
  const list = within(screen.getByRole("listbox", { name: "Ordenar por" }));
  expect(list.getByRole("option", { selected: true }).textContent).toBe(
    "Nombre, de la A a la Z",
  );

  fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
  fireEvent.keyDown(document.activeElement!, { key: "Enter" });
  expect(router.push).toHaveBeenLastCalledWith(
    "/categorias/cuadernos?orden=nuevos",
  );
  expect(screen.queryByRole("listbox")).toBeNull();
});

test("a search titles the page with what was searched and keeps it in every link", () => {
  listing({ total: 2, wholeCatalog: true, q: "cuaderno", sort: "relevantes" });

  screen.getByRole("heading", { level: 1, name: "Resultados para “cuaderno”" });
  expect(href("Cuadernos")).toBe("/categorias/cuadernos?q=cuaderno");
});

test("a search within a category says where it searched", () => {
  listing({ total: 2, q: "cuaderno" });

  screen.getByText("2 productos en Cuadernos");
});

test("a search with no results suggests other words, the whole catalog and the categories", () => {
  listing({ total: 0, products: [], q: "lapicera", sort: "relevantes" });

  screen.getByRole("heading", {
    name: "No encontramos productos para “lapicera”.",
  });
  expect(
    screen
      .getByRole("link", { name: "buscá en todo el catálogo" })
      .getAttribute("href"),
  ).toBe("/categorias?q=lapicera");
  const empty = within(screen.getByRole("region", { name: /No encontramos/ }));
  expect(empty.getByRole("link", { name: "Arte" }).getAttribute("href")).toBe(
    "/categorias/arte",
  );
});

test("the search has a chip that removes only the search", () => {
  listing({ total: 2, q: "cuaderno", offers: true });

  expect(
    screen
      .getByRole("link", { name: "Quitar búsqueda cuaderno" })
      .getAttribute("href"),
  ).toBe("/categorias/cuadernos?orden=nombre&ofertas=1");
});

test("a search alone has its chip but nothing to clear", () => {
  listing({ total: 2, wholeCatalog: true, q: "cuaderno", sort: "relevantes" });

  expect(
    screen
      .getByRole("link", { name: "Quitar búsqueda cuaderno" })
      .getAttribute("href"),
  ).toBe("/categorias");
  expect(screen.queryByRole("link", { name: "Limpiar filtros" })).toBeNull();
});

test("clearing the filters keeps the search", () => {
  listing({
    total: 0,
    products: [],
    wholeCatalog: true,
    q: "lápiz",
    offers: true,
    sort: "relevantes",
  });

  for (const link of screen.getAllByRole("link", { name: "Limpiar filtros" })) {
    expect(link.getAttribute("href")).toBe("/categorias?q=l%C3%A1piz");
  }
});

test("a link opened in a new tab is left to the browser", () => {
  listing({ total: 50, page: 2 });
  // jsdom cannot follow the link the browser would open.
  document.addEventListener("click", (event) => event.preventDefault(), {
    once: true,
  });

  fireEvent.click(
    within(screen.getByRole("navigation", { name: "Páginas" })).getByRole(
      "link",
      { name: "Página 3" },
    ),
    { ctrlKey: true },
  );

  expect(router.push).not.toHaveBeenCalled();
});

// The server answering a navigation, as Next does it: the new listing suspends under a boundary that is already on
// screen, so the previous one stays until the answer arrives.
test("a change shows as applied at once while the old results stay, dimmed, until the new ones arrive", async () => {
  let answer = () => {};
  function Server() {
    const [served, setServed] = useState<{
      offers: boolean;
      wait?: Promise<void>;
    }>({
      offers: false,
    });
    useEffect(() => {
      router.push.mockImplementation(() =>
        setServed({
          offers: true,
          wait: new Promise<void>((resolve) => (answer = resolve)),
        }),
      );
    }, []);
    if (served.wait) use(served.wait);
    return (
      <Page
        category={category}
        categories={categories}
        products={products}
        total={2}
        query={{
          slug: "cuadernos",
          sort: "nombre",
          offers: served.offers,
          news: false,
          page: 1,
        }}
        canSeePrices={false}
      />
    );
  }
  render(
    <Suspense fallback={<p>Cargando el catálogo…</p>}>
      <Server />
    </Suspense>,
  );
  const offers = () => panel().getByRole("switch", { name: "Solo ofertas" });
  const results = () =>
    screen.getByText("Cuaderno CU-0412").closest("[aria-busy]")!;

  await act(async () => fireEvent.click(offers()));

  expect(offers().getAttribute("aria-checked")).toBe("true");
  expect(screen.getAllByRole("article")).toHaveLength(2);
  expect(screen.queryByText("Cargando el catálogo…")).toBeNull();
  expect(results().getAttribute("aria-busy")).toBe("true");
  screen.getByText("Actualizando los resultados…");

  await act(async () => answer());

  await waitFor(() =>
    expect(results().getAttribute("aria-busy")).toBe("false"),
  );
  expect(offers().getAttribute("aria-checked")).toBe("true");
  expect(screen.queryByText("Actualizando los resultados…")).toBeNull();
});
