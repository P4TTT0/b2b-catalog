import { expect, test } from "vitest";

import { categorySlug, slugAttempt } from "./categorySlug";

test.each([
  ["Cuadernos y agendas", "cuadernos-y-agendas"],
  ["Papelería & Útiles", "papeleria-utiles"],
  ["  Niños  ", "ninos"],
  ["Mochilas 2027", "mochilas-2027"],
  ["¡¡¡", "categoria"],
])("%s becomes %s", (name, slug) => {
  expect(categorySlug(name)).toBe(slug);
});

test("a taken slug gets -2, -3 and so on", () => {
  expect([0, 1, 2].map((attempt) => slugAttempt("mochilas", attempt))).toEqual([
    "mochilas",
    "mochilas-2",
    "mochilas-3",
  ]);
});
