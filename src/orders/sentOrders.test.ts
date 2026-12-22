import { beforeEach, describe, expect, it, vi } from "vitest";

import { clientSearch } from "./clientSearch";
import { getOrderList, ORDERS_PAGE_SIZE } from "./sentOrders";

const db = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
  answer: {} as { data: unknown; count: number | null; error: unknown },
}));

// A query builder that records each call and, when awaited, gives the answer the test set.
vi.mock("@/auth/sessionClient", () => {
  const builder: object = new Proxy(
    {},
    {
      get: (_, name: string) =>
        name === "then"
          ? (resolve: (value: unknown) => void) => resolve(db.answer)
          : (...args: unknown[]) => {
              db.calls.push([name, ...args]);
              return builder;
            },
    },
  );
  return { createSessionClient: async () => ({ from: () => builder }) };
});
vi.mock("next/cache", () => ({ io: async () => {} }));

const row = {
  id: "order-1",
  created_at: "2026-11-16T17:32:00Z",
  client: {
    store_name: "Librería San Martín",
    business_name: "San Martín SRL",
  },
  order_items: [
    { quantity: 24, unit_price: 1000 },
    { quantity: 12, unit_price: 500.5 },
  ],
};

beforeEach(() => {
  db.calls.length = 0;
  db.answer = { data: [row], count: 45, error: null };
});

describe("getOrderList", () => {
  it("sums each order like its own page: lines as products, the total with IVA", async () => {
    const list = await getOrderList({ page: 1 });

    expect(list.orders).toEqual([
      {
        id: "order-1",
        sentAt: "2026-11-16T17:32:00Z",
        client: {
          storeName: "Librería San Martín",
          businessName: "San Martín SRL",
        },
        products: 2,
        // Net 30006, plus 21% IVA (6301.26), rounded once.
        total: 36307.26,
      },
    ]);
    expect(list.total).toBe(45);
    expect(list.pages).toBe(3);
  });

  it("reads the newest first, one page at a time", async () => {
    await getOrderList({ page: 2 });

    expect(db.calls).toContainEqual([
      "order",
      "created_at",
      { ascending: false },
    ]);
    expect(db.calls).toContainEqual([
      "range",
      ORDERS_PAGE_SIZE,
      2 * ORDERS_PAGE_SIZE - 1,
    ]);
  });

  it("reads the oldest first and a page of the size it is given", async () => {
    await getOrderList({
      page: 2,
      pageSize: 5,
      order: { column: "date", descending: false },
    });

    expect(db.calls).toContainEqual([
      "order",
      "created_at",
      { ascending: true },
    ]);
    expect(db.calls).toContainEqual(["range", 5, 9]);
  });

  it("sorts by the net total first, then by date, then by id", async () => {
    await getOrderList({
      page: 1,
      order: { column: "total", descending: true },
    });

    const orders = db.calls.filter(([name]) => name === "order");
    expect(orders).toEqual([
      ["order", "net_total", { ascending: false }],
      ["order", "created_at", { ascending: false }],
      ["order", "id"],
    ]);
  });

  it("a page past the last one is empty, not an error", async () => {
    db.answer = { data: null, count: 45, error: { code: "PGRST103" } };

    await expect(getOrderList({ page: 9 })).resolves.toEqual({
      orders: [],
      total: 45,
      pages: 0,
    });
  });

  it("narrows to the clients whose trade or legal name holds the search", async () => {
    await getOrderList({ page: 1, client: "San Martín" });

    expect(db.calls).toContainEqual([
      "or",
      "store_name.ilike.*San Martín*,business_name.ilike.*San Martín*",
      { referencedTable: "clients" },
    ]);
  });

  it("without a search it lists every order it can read", async () => {
    await getOrderList({ page: 1, client: "%,()" });

    expect(db.calls.some(([name]) => name === "or")).toBe(false);
  });
});

describe("clientSearch", () => {
  it("keeps letters, accents, digits, spaces and dashes, so nothing changes the filter", () => {
    expect(clientSearch("  Librería, (San*Martín)  ")).toBe(
      "Librería San Martín",
    );
    expect(clientSearch("La 25-B")).toBe("La 25-B");
  });
});
