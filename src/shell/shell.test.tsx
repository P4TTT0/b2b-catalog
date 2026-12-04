import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeAll, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";
import type { Category } from "@/catalog/categories";

import { Header } from "./Header";
import { MobileMenu } from "./MobileMenu";
import { StickyHeader } from "./StickyHeader";
import { TopNav } from "./TopNav";

const categories: Promise<Category[]> = Promise.resolve([
  { slug: "cuadernos", name: "Cuadernos", icon: "notebook", accent: "pink" },
  { slug: "arte", name: "Arte", icon: "palette", accent: "aqua" },
]);

const viewer: Promise<Viewer> = Promise.resolve({ kind: "guest" });

vi.mock("next/navigation", () => ({
  usePathname: () => "/categorias/arte",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {} }),
}));

// jsdom does not implement popovers (a closed one stays in the accessibility tree there, hence hidden: true): the stubs open and close the element and fire the toggle event the menu listens to.
beforeAll(() => {
  const toggle = (element: HTMLElement, newState: "open" | "closed") => {
    const event = new Event("toggle");
    Object.assign(event, { newState });
    element.dispatchEvent(event);
  };
  HTMLElement.prototype.showPopover = function () {
    this.setAttribute("data-open", "");
    toggle(this, "open");
  };
  HTMLElement.prototype.hidePopover = function () {
    this.removeAttribute("data-open");
    toggle(this, "closed");
  };
});

test("categories menu opens with its button and closes on Escape", async () => {
  await act(async () => render(<TopNav categories={categories} />));
  const button = screen.getByRole("button", { name: "Categorías" });

  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const arte = await screen.findByRole("link", { name: "Arte" });
  expect(arte.getAttribute("href")).toBe("/categorias/arte");

  fireEvent.keyDown(document, { key: "Escape" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("link", { name: "Arte" })).toBeNull();
  expect(document.activeElement).toBe(button);
});

test("categories menu opens on hover and closes when the pointer leaves", async () => {
  await act(async () => render(<TopNav categories={categories} />));
  const button = screen.getByRole("button", { name: "Categorías" });

  fireEvent.mouseEnter(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  await screen.findByRole("link", { name: "Arte" });

  fireEvent.mouseLeave(button);
  // After a short delay, so the pointer can cross from the button to the panel.
  await waitFor(() =>
    expect(button.getAttribute("aria-expanded")).toBe("false"),
  );
});

test("header floats once the page scrolls and docks back at the top", () => {
  render(<StickyHeader>Lionel</StickyHeader>);
  const header = screen.getByRole("banner");
  expect(header.hasAttribute("data-floating")).toBe(false);

  window.scrollY = 120;
  fireEvent.scroll(window);
  expect(header.hasAttribute("data-floating")).toBe(true);

  window.scrollY = 0;
  fireEvent.scroll(window);
  expect(header.hasAttribute("data-floating")).toBe(false);
});

test("header row runs logo, search, menu and cart in that order", async () => {
  await act(async () =>
    render(<Header categories={categories} viewer={viewer} />),
  );
  const row = [
    screen.getByRole("link", { name: "Distribuidora Lionel, inicio" }),
    screen.getByRole("search"),
    screen.getByRole("button", { name: "Abrir menú" }),
    screen.getByRole("link", { name: "Tu pedido" }),
  ];

  for (const [index, element] of row.slice(1).entries()) {
    expect(
      row[index].compareDocumentPosition(element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  }
});

function renderMobileMenu(names: string[]) {
  const many: Promise<Category[]> = Promise.resolve(
    names.map((name) => ({
      slug: name.toLowerCase(),
      name,
      icon: "tag" as const,
      accent: "sky" as const,
    })),
  );
  return act(async () =>
    render(<MobileMenu categories={many} viewer={viewer} />),
  );
}

test("mobile menu closes after choosing a link", async () => {
  await act(async () =>
    render(<MobileMenu categories={categories} viewer={viewer} />),
  );
  const panel = document.querySelector<HTMLElement>("[popover]")!;
  // jsdom has no popover invokers: check the wiring, then open it by hand.
  expect(
    screen
      .getByRole("button", { name: "Abrir menú" })
      .getAttribute("popovertarget"),
  ).toBe(panel.id);

  act(() => panel.showPopover());
  expect(screen.getByRole("button", { name: "Cerrar menú" })).toBeDefined();

  fireEvent.click(
    await screen.findByRole("link", { name: "Cuadernos", hidden: true }),
  );
  expect(screen.getByRole("button", { name: "Abrir menú" })).toBeDefined();
});

test("mobile menu shows six categories and counts the rest", async () => {
  await renderMobileMenu([
    "Uno",
    "Dos",
    "Tres",
    "Cuatro",
    "Cinco",
    "Seis",
    "Siete",
    "Ocho",
    "Nueve",
  ]);

  const nav = screen.getByRole("navigation", {
    name: "Categorías",
    hidden: true,
  });
  expect(within(nav).getAllByRole("listitem", { hidden: true })).toHaveLength(
    6,
  );
  expect(
    within(nav)
      .getByRole("link", { name: "Ver las 9 categorías", hidden: true })
      .getAttribute("href"),
  ).toBe("/categorias");
});

test("mobile menu links to the whole catalog when every category fits", async () => {
  await renderMobileMenu(["Uno", "Dos", "Tres", "Cuatro", "Cinco", "Seis"]);

  const nav = screen.getByRole("navigation", {
    name: "Categorías",
    hidden: true,
  });
  expect(within(nav).getAllByRole("listitem", { hidden: true })).toHaveLength(
    6,
  );
  within(nav).getByRole("link", { hidden: true, name: "Ver todo el catálogo" });
});

test("desktop nav holds only Inicio and Categorías", async () => {
  await act(async () => render(<TopNav categories={categories} />));

  const nav = screen.getByRole("navigation", { name: "Principal" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Inicio"]);
  within(nav).getByRole("button", { name: "Categorías" });
});
