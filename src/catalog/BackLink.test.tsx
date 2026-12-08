import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { BackLink } from "./BackLink";

afterEach(() => {
  vi.restoreAllMocks();
  delete (window as { navigation?: unknown }).navigation;
});

function cameFrom(index: number) {
  Object.assign(window, { navigation: { currentEntry: { index } } });
}

test("after a page of the store it goes back in the history, which keeps the listing's filters and scroll", () => {
  cameFrom(1);
  const back = vi.spyOn(history, "back").mockImplementation(() => {});
  render(<BackLink fallback="/categorias/escolar" />);

  const link = screen.getByRole("link", { name: "Volver" });
  expect(fireEvent.click(link)).toBe(false);
  expect(back).toHaveBeenCalledOnce();
});

test("as the first page of the visit it is a plain link to the fallback", () => {
  cameFrom(0);
  const back = vi.spyOn(history, "back").mockImplementation(() => {});
  render(<BackLink fallback="/categorias/escolar" />);

  const link = screen.getByRole("link", { name: "Volver" });
  expect(link.getAttribute("href")).toBe("/categorias/escolar");
  fireEvent.click(link);
  expect(back).not.toHaveBeenCalled();
});

test("a click with a modifier is the browser's: it opens the fallback in a new tab", () => {
  cameFrom(1);
  const back = vi.spyOn(history, "back").mockImplementation(() => {});
  render(<BackLink fallback="/categorias/escolar" />);

  fireEvent.click(screen.getByRole("link", { name: "Volver" }), {
    ctrlKey: true,
  });
  expect(back).not.toHaveBeenCalled();
});
