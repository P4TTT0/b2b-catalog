import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Suspense, use, useState } from "react";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";

import { countListing } from "./actions";
import type { CategoryNode } from "./categories";
import { FilterSheet } from "./FilterSheet";
import type { ListingSort } from "./listingQuery";
import { ListingNavigation } from "./ListingNavigation";

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./actions", () => ({ countListing: vi.fn() }));

const categories: CategoryNode[] = [
  {
    id: "1",
    slug: "escolar",
    name: "Escolar",
    icon: "tag",
    accent: "sky",
    children: [{ id: "3", slug: "mochilas", name: "Mochilas" }],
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

// jsdom has no matchMedia: the stub lets a test move the viewport to the desktop layout.
let growToDesktop: (matches: boolean) => void;
beforeEach(() => {
  router.push.mockReset();
  vi.mocked(countListing).mockReset().mockResolvedValue(5);
  window.matchMedia = vi.fn(
    () =>
      ({
        addEventListener: (
          _: string,
          listener: (e: MediaQueryListEvent) => void,
        ) => {
          growToDesktop = (matches) =>
            listener({ matches } as MediaQueryListEvent);
        },
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
});

function sheet(
  props: {
    canSeePrices?: boolean;
    offers?: boolean;
    sort?: ListingSort;
    slug?: string;
  } = {},
) {
  const query = {
    slug: props.slug,
    sort: props.sort ?? "relevantes",
    offers: props.offers ?? false,
    news: false,
    page: 3,
  };
  render(
    <ListingNavigation query={query}>
      <FilterSheet
        categories={categories}
        query={query}
        total={30}
        canSeePrices={props.canSeePrices ?? false}
      />
    </ListingNavigation>,
  );
}

const trigger = () =>
  screen.getByRole("button", { name: /^Filtrar y ordenar/ });
const open = () => fireEvent.click(trigger());
const modal = () => screen.getByRole("dialog", { name: "Filtrar y ordenar" });
const dialog = () => within(modal());
const isOpen = () =>
  screen.getByRole("dialog", { hidden: true }).hasAttribute("open");

// A count the test resolves by hand, to answer requests out of order.
function pendingCounts() {
  const resolvers: ((count: number) => void)[] = [];
  vi.mocked(countListing).mockImplementation(
    () => new Promise((resolve) => resolvers.push(resolve)),
  );
  return resolvers;
}

test("the trigger shows how many filters are active", () => {
  sheet({ offers: true });

  screen.getByRole("button", {
    name: /Filtrar y ordenar\s*1\s*filtros activos/,
  });
});

test("applying the draft goes to its URL, on the first page", async () => {
  vi.mocked(countListing).mockResolvedValue(7);
  sheet();
  open();

  fireEvent.click(dialog().getByRole("switch", { name: "Solo novedades" }));
  fireEvent.click(dialog().getByRole("button", { name: "Escolar" }));
  fireEvent.click(dialog().getByRole("radio", { name: "Más nuevos" }));
  fireEvent.click(
    await dialog().findByRole("button", { name: "Ver 7 productos" }),
  );

  expect(countListing).toHaveBeenLastCalledWith({
    slug: "escolar",
    offers: false,
    news: true,
  });
  expect(router.push).toHaveBeenCalledWith(
    "/categorias/escolar?orden=nuevos&novedades=1",
  );
  expect(isOpen()).toBe(false);
});

test("a category opens its subcategories in the sheet", () => {
  sheet();
  open();
  expect(dialog().queryByRole("button", { name: "Mochilas" })).toBeNull();

  fireEvent.click(dialog().getByRole("button", { name: "Escolar" }));
  fireEvent.click(dialog().getByRole("button", { name: "Mochilas" }));

  expect(
    dialog()
      .getByRole("button", { name: "Mochilas" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
});

test("with no results the button is disabled and says why", async () => {
  vi.mocked(countListing).mockResolvedValue(0);
  sheet();
  open();

  fireEvent.click(dialog().getByRole("switch", { name: "Solo ofertas" }));

  await dialog().findByText(
    "No hay productos con estos filtros. Quitá alguno.",
  );
  expect(
    (
      dialog().getByRole("button", {
        name: "Ver 0 productos",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});

test("the draft that equals the current listing needs no request", () => {
  sheet({ offers: true });
  open();

  dialog().getByRole("button", { name: "Ver 30 productos" });
  expect(countListing).not.toHaveBeenCalled();
});

test("a slow count for an older draft does not replace the newer one", async () => {
  const resolvers = pendingCounts();
  sheet();
  open();

  fireEvent.click(dialog().getByRole("switch", { name: "Solo ofertas" }));
  fireEvent.click(dialog().getByRole("switch", { name: "Solo novedades" }));
  const [older, newer] = resolvers;
  newer(7);
  await dialog().findByRole("button", { name: "Ver 7 productos" });
  older(3);
  await Promise.resolve();

  dialog().getByRole("button", { name: "Ver 7 productos" });
});

test("when the count fails the button stays usable, without a number", async () => {
  vi.mocked(countListing).mockRejectedValue(new Error("down"));
  sheet();
  open();

  fireEvent.click(dialog().getByRole("switch", { name: "Solo ofertas" }));

  await vi.waitFor(() => expect(countListing).toHaveBeenCalled());
  const apply = dialog().getByRole("button", {
    name: "Ver productos",
  }) as HTMLButtonElement;
  expect(apply.disabled).toBe(false);
  expect(dialog().queryByRole("status")).toBeNull();
});

test("closing with the X, Escape or a tap on the backdrop discards the draft", () => {
  sheet();
  const discards = [
    () => fireEvent.click(dialog().getByRole("button", { name: "Cerrar" })),
    // Escape closes a modal dialog natively, which fires close.
    () => fireEvent(modal(), new Event("close")),
    // A tap on the backdrop lands on the dialog itself.
    () => fireEvent.click(modal()),
  ];

  for (const discard of discards) {
    open();
    fireEvent.click(dialog().getByRole("switch", { name: "Solo ofertas" }));
    discard();
    open();

    expect(
      dialog()
        .getByRole("switch", { name: "Solo ofertas" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    fireEvent.click(dialog().getByRole("button", { name: "Cerrar" }));
  }
  expect(router.push).not.toHaveBeenCalled();
});

test("a tap inside the sheet does not close it", () => {
  sheet();
  open();

  fireEvent.click(dialog().getByRole("switch", { name: "Solo ofertas" }));

  expect(isOpen()).toBe(true);
});

test("closing returns focus to the trigger", () => {
  sheet();
  open();

  fireEvent.click(dialog().getByRole("button", { name: "Cerrar" }));

  expect(document.activeElement).toBe(trigger());
});

test("reopening after applying starts again from the listing, not from the applied draft", () => {
  sheet();
  open();
  fireEvent.click(dialog().getByRole("switch", { name: "Solo ofertas" }));
  fireEvent.click(dialog().getByRole("button", { name: /^Ver/ }));

  open();

  expect(
    dialog()
      .getByRole("switch", { name: "Solo ofertas" })
      .getAttribute("aria-checked"),
  ).toBe("false");
});

// The server still answering the applied draft, as Next does it: the new listing suspends while the old one stays.
test("reopening while the applied change loads starts from that change, so applying again does not undo it", async () => {
  const served = {
    sort: "relevantes" as const,
    offers: false,
    news: false,
    page: 1,
  };
  function Server() {
    const [wait, setWait] = useState<Promise<void>>();
    router.push.mockImplementation(() => setWait(new Promise(() => {})));
    if (wait) use(wait);
    return (
      <ListingNavigation query={served}>
        <FilterSheet
          categories={categories}
          query={served}
          total={30}
          canSeePrices={false}
        />
      </ListingNavigation>
    );
  }
  render(
    <Suspense fallback={<p>Cargando</p>}>
      <Server />
    </Suspense>,
  );
  open();
  fireEvent.click(dialog().getByRole("switch", { name: "Solo ofertas" }));
  const apply = await dialog().findByRole("button", { name: /^Ver 5/ });
  await act(async () => fireEvent.click(apply));

  open();

  expect(
    dialog()
      .getByRole("switch", { name: "Solo ofertas" })
      .getAttribute("aria-checked"),
  ).toBe("true");
});

test("an open sheet closes when the screen grows to the desktop layout", () => {
  sheet();
  open();

  growToDesktop(true);

  expect(isOpen()).toBe(false);
});

test("clearing empties the draft filters and keeps the order", async () => {
  sheet({ offers: true, sort: "nombre" });
  open();

  fireEvent.click(dialog().getByRole("button", { name: "Limpiar" }));
  fireEvent.click(await dialog().findByRole("button", { name: /^Ver 5/ }));

  expect(router.push).toHaveBeenCalledWith("/categorias?orden=nombre");
});

test("clearing removes the category too", async () => {
  sheet({ slug: "escolar" });
  open();

  fireEvent.click(dialog().getByRole("button", { name: "Limpiar" }));
  fireEvent.click(await dialog().findByRole("button", { name: /^Ver 5/ }));

  expect(router.push).toHaveBeenCalledWith("/categorias");
});

test("only those who see prices can pick a price order", () => {
  sheet();
  open();

  expect(dialog().queryByRole("radio", { name: "Menor precio" })).toBeNull();
});

test("an approved client can pick a price order", () => {
  sheet({ canSeePrices: true });
  open();
  fireEvent.click(dialog().getByRole("radio", { name: "Menor precio" }));
  fireEvent.click(dialog().getByRole("button", { name: /^Ver/ }));

  expect(router.push).toHaveBeenCalledWith("/categorias?orden=menor-precio");
});
