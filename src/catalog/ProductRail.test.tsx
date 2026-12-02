import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { ProductRail } from "./ProductRail";
import type { Product } from "./product";

const products: Product[] = Array.from({ length: 6 }, (_, i) => ({
  code: `PR-000${i}`,
  name: `Producto ${i}`,
  href: `/productos/pr-000${i}`,
  category: { slug: "escolar", name: "Escolar", icon: "tag", accent: "sky" },
  minQuantity: 12,
  step: 12,
  badge: "nuevo",
}));

// jsdom has no matchMedia: motion is allowed unless a test turns it off.
let reducedMotion = false;
beforeEach(() => {
  reducedMotion = false;
  window.matchMedia = vi.fn(
    (query: string) =>
      ({
        matches: reducedMotion && query.includes("reduce"),
      }) as MediaQueryList,
  );
});

// jsdom has no layout: give the list the sizes of 6 cards with 4 in view.
// The gap between cards puts the end just under half a width away.
function layOut(scrollLeft: number) {
  const list = screen.getByRole("list");
  Object.defineProperties(list, {
    clientWidth: { value: 1000, configurable: true },
    scrollWidth: { value: 1490, configurable: true },
    scrollLeft: { value: scrollLeft, configurable: true },
  });
  list.scrollBy = vi.fn();
  fireEvent.scroll(list);
  return list;
}

function renderRail() {
  render(
    <ProductRail
      id="news"
      title="Novedades"
      href="/novedades"
      products={products}
    />,
  );
}

const arrow = (name: string) =>
  screen.getByRole("button", { name: `Novedades: ${name}` });

const activeDot = () =>
  [...screen.getByTestId("rail-dots").children].findIndex(
    (dot) => dot.getAttribute("data-active") === "true",
  );

test("at the start, the first page is active and only the forward arrow scrolls", () => {
  renderRail();
  const list = layOut(0);

  expect(activeDot()).toBe(0);
  expect(arrow("anteriores").getAttribute("aria-disabled")).toBe("true");
  expect(arrow("siguientes").getAttribute("aria-disabled")).toBe("false");

  fireEvent.click(arrow("anteriores"));
  expect(list.scrollBy).not.toHaveBeenCalled();
  fireEvent.click(arrow("siguientes"));
  expect(list.scrollBy).toHaveBeenCalledWith({
    left: 1000,
    behavior: "smooth",
  });
});

test("at the end, the last page is active and only the back arrow scrolls", () => {
  renderRail();
  const list = layOut(490);

  expect(activeDot()).toBe(1);
  expect(arrow("siguientes").getAttribute("aria-disabled")).toBe("true");

  fireEvent.click(arrow("siguientes"));
  expect(list.scrollBy).not.toHaveBeenCalled();
  fireEvent.click(arrow("anteriores"));
  expect(list.scrollBy).toHaveBeenCalledWith({
    left: -1000,
    behavior: "smooth",
  });
});

test("a disabled arrow keeps keyboard focus", () => {
  renderRail();
  layOut(490);

  arrow("siguientes").focus();
  expect(document.activeElement).toBe(arrow("siguientes"));
});

test("with reduced motion, the arrows jump instead of gliding", () => {
  reducedMotion = true;
  renderRail();
  const list = layOut(0);

  fireEvent.click(arrow("siguientes"));
  expect(list.scrollBy).toHaveBeenCalledWith({
    left: 1000,
    behavior: "instant",
  });
});
