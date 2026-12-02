import { expect, test } from "vitest";

import { safeNextPath } from "./nextPath";

test.each([
  ["/productos/a-100", "/productos/a-100"],
  ["/categorias/arte?pagina=2", "/categorias/arte?pagina=2"],
  ["/", "/"],
])("keeps the internal path %s", (value, expected) => {
  expect(safeNextPath(value)).toBe(expected);
});

test.each([
  undefined,
  "",
  "productos",
  "//evil.com",
  "/\\evil.com",
  "/\t/evil.com",
  "https://evil.com",
  "javascript:alert(1)",
])("falls back to the home for %j", (value) => {
  expect(safeNextPath(value)).toBe("/");
});

// /ingresar sends a signed-in user to next: pointing next at it would reload the page forever.
test.each([
  "/ingresar",
  "/ingresar?next=/ingresar",
  "/ingresar#registro",
  "/ingresar/",
  "/%69ngresar",
])("falls back to the home for the login page itself, %j", (value) => {
  expect(safeNextPath(value)).toBe("/");
});

test("keeps a page whose path only starts like the login page", () => {
  expect(safeNextPath("/ingresar-ayuda")).toBe("/ingresar-ayuda");
});
