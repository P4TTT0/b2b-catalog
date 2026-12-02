import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { LogInLink } from "./LogInLink";

const url = vi.hoisted(() => ({ pathname: "/", search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => url.pathname,
  useSearchParams: () => new URLSearchParams(url.search),
}));

const href = () => screen.getByRole("link").getAttribute("href");

test("it carries the current page, query string included, as next", () => {
  url.pathname = "/categorias/arte";
  url.search = "orden=nombre&pagina=2";
  render(<LogInLink>Ingresá</LogInLink>);

  expect(href()).toBe(
    "/ingresar?next=" +
      encodeURIComponent("/categorias/arte?orden=nombre&pagina=2"),
  );
});

test("on a page without a query string next is just the path", () => {
  url.pathname = "/productos/a-100";
  url.search = "";
  render(<LogInLink>Ingresá</LogInLink>);

  expect(href()).toBe("/ingresar?next=%2Fproductos%2Fa-100");
});

test("on the login itself it does not nest next", () => {
  url.pathname = "/ingresar";
  url.search = "next=%2Fproductos%2Fa-100";
  render(<LogInLink>Ingresá</LogInLink>);

  expect(href()).toBe("/ingresar");
});
