import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET } from "./route";

const db = vi.hoisted(() => ({
  settings: null as null | {
    email: string;
    minOrderNet: number;
    instagram: string | null;
  },
}));

vi.mock("@/catalog/categories", () => ({
  getCategoryTree: async () => [
    {
      slug: "escolar",
      name: "Escolar",
      children: [{ slug: "mochilas", name: "Mochilas" }],
    },
    { slug: "oficina", name: "Oficina", children: [] },
  ],
}));
vi.mock("@/settings/siteSettings", async (original) => ({
  ...(await original<object>()),
  findSiteSettings: async () => db.settings,
}));

beforeEach(() => vi.stubEnv("SITE_URL", "https://lionel.example"));
afterEach(() => vi.unstubAllEnvs());

test("tells who the distributor is, how to buy, its categories and its contact, as Markdown", async () => {
  db.settings = {
    email: "pedidos@example.com",
    minOrderNet: 130000,
    instagram: "lionel",
  };

  const response = await GET();
  const text = await response.text();

  expect(response.headers.get("Content-Type")).toContain("text/markdown");
  expect(text).toMatch(/^# Distribuidora Lionel\n\n> Distribuidora mayorista/);
  expect(text).toContain("https://lionel.example/ingresar");
  expect(text).not.toContain("mínimo");
  expect(text).not.toContain("130");
  expect(text).toContain(
    "- [Escolar](https://lionel.example/categorias/escolar): Mochilas",
  );
  expect(text).toContain(
    "- [Oficina](https://lionel.example/categorias/oficina)\n",
  );
  expect(text).toContain("- Email: pedidos@example.com");
  expect(text).toContain(
    "- Instagram: [@lionel](https://www.instagram.com/lionel/)",
  );
});

test("without the settings it leaves out the contact, and still answers", async () => {
  db.settings = null;

  const text = await (await GET()).text();

  expect(text).toContain("## Categorías");
  expect(text).not.toContain("## Contacto");
});
