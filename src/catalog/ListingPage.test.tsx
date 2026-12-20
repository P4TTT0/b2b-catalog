import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { ListingPage } from "./ListingPage";

const catalog = vi.hoisted(() => ({ getListing: vi.fn(), getViewer: vi.fn() }));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/auth/viewer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/viewer")>()),
  getViewer: catalog.getViewer,
}));
vi.mock("./categories", () => ({ getCategoryTree: vi.fn() }));
vi.mock("./CategoryListing", () => ({ CategoryListing: () => null }));
vi.mock("./products", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./products")>()),
  getListing: catalog.getListing,
}));

const approved: Viewer = {
  kind: "user",
  client: {
    status: "approved",
    businessName: "Librería",
    minimumRequired: false,
  },
};

const visit = (
  query: Record<string, string>,
  slug: string | undefined = "cuadernos",
) =>
  ListingPage({
    params: slug ? Promise.resolve({ slug }) : undefined,
    searchParams: Promise.resolve(query),
  });

function listingWith(total: number) {
  catalog.getListing.mockResolvedValue({
    // Never empty when there are products: a huge offset still gets the first page back.
    products: total > 0 ? [{ code: "CU-0412" }] : [],
    total,
  });
}

beforeEach(() => {
  catalog.getListing.mockReset();
  catalog.getViewer.mockResolvedValue({ kind: "guest" });
});

test("a page number PostgREST ignores is not found, not the first page again", async () => {
  listingWith(50);

  await expect(visit({ pagina: "1e20" })).rejects.toThrow("not found");
});

test("the last page exists and the next one does not", async () => {
  listingWith(50);

  await expect(visit({ pagina: "3" })).resolves.toBeTruthy();
  await expect(visit({ pagina: "4" })).rejects.toThrow("not found");
});

test("an empty listing has a first page and no second one", async () => {
  listingWith(0);

  await expect(visit({ pagina: "1" }, undefined)).resolves.toBeTruthy();
  await expect(visit({ pagina: "2" }, undefined)).rejects.toThrow("not found");
});

test("an unknown category is not found", async () => {
  catalog.getListing.mockResolvedValue(null);

  await expect(visit({})).rejects.toThrow("not found");
});

test("the category, filters, order and page come from the route and the URL", async () => {
  listingWith(50);

  await visit({ orden: "nombre", ofertas: "1", novedades: "1", pagina: "2" });

  expect(catalog.getListing).toHaveBeenCalledWith({
    slug: "cuadernos",
    sort: "nombre",
    offers: true,
    news: true,
    page: 2,
  });
});

test("a visitor asking for a price order gets the default one", async () => {
  listingWith(50);

  await visit({ orden: "menor-precio" });

  expect(catalog.getListing).toHaveBeenCalledWith(
    expect.objectContaining({ sort: "relevantes" }),
  );
});

test("an approved client can order by price", async () => {
  catalog.getViewer.mockResolvedValue(approved);
  listingWith(50);

  await visit({ orden: "mayor-precio" });

  expect(catalog.getListing).toHaveBeenCalledWith(
    expect.objectContaining({ sort: "mayor-precio" }),
  );
});

test("a client still pending asking for a price order gets the default one", async () => {
  catalog.getViewer.mockResolvedValue({
    kind: "user",
    client: {
      status: "pending",
      businessName: "Librería",
      minimumRequired: false,
    },
  });
  listingWith(50);

  await visit({ orden: "mayor-precio" });

  expect(catalog.getListing).toHaveBeenCalledWith(
    expect.objectContaining({ sort: "relevantes" }),
  );
});
