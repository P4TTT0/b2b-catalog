import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { getCartCount, getCartSnapshot } from "./cart";
import { cartLineKey } from "./cartLineKey";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  viewer: null as unknown as Viewer,
  rows: { data: [], error: null } as { data: unknown; error: unknown },
  result: { count: 0, error: null } as { count: number; error: unknown },
}));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => ({
      select: (columns: string, options: object) => {
        mocks.select(columns, options);
        // The badge awaits the select itself; the snapshot goes on to type it.
        return Object.assign(Promise.resolve(mocks.result), {
          overrideTypes: () => Promise.resolve(mocks.rows),
        });
      },
    }),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.result = { count: 3, error: null };
  mocks.viewer = {
    kind: "user",
    client: {
      status: "approved",
      businessName: "Librería Sol",
      minimumRequired: false,
    },
  };
  mocks.rows = { data: [], error: null };
});

// RLS hides a deactivated product, and the inner join drops the cart lines that point at it.
test("the badge counts only lines whose product is still visible", async () => {
  expect(await getCartCount()).toBe(3);
  expect(mocks.select.mock.calls[0][0]).toContain("products!inner");
});

test("a failure counts as an empty cart", async () => {
  mocks.result = { count: 0, error: { code: "XX000" } };
  expect(await getCartCount()).toBe(0);
});

test.each<[string, Viewer]>([
  ["a visitor", { kind: "guest" }],
  ["an admin", { kind: "admin" }],
  [
    "a pending client",
    {
      kind: "user",
      client: {
        status: "pending",
        businessName: "Sol",
        minimumRequired: false,
      },
    },
  ],
])("%s has an empty snapshot and nothing is queried", async (_, viewer) => {
  mocks.viewer = viewer;

  expect(await getCartSnapshot()).toEqual({});
  expect(mocks.select).not.toHaveBeenCalled();
});

test("the snapshot maps the lines by product code and variant", async () => {
  mocks.rows = {
    data: [
      { id: "line-1", quantity: 20, product: { code: "A-100" }, variant: null },
      {
        id: "line-2",
        quantity: 6,
        product: { code: "B-200" },
        variant: { name: "Rojo" },
      },
    ],
    error: null,
  };

  const snapshot = await getCartSnapshot();
  expect(snapshot[cartLineKey("A-100")]).toEqual({
    lineId: "line-1",
    quantity: 20,
  });
  expect(snapshot[cartLineKey("B-200", "Rojo")]).toEqual({
    lineId: "line-2",
    quantity: 6,
  });
  expect(snapshot[cartLineKey("B-200")]).toBeUndefined();
});

test("a failed query gives an empty snapshot", async () => {
  mocks.rows = { data: null, error: { code: "XX000" } };

  expect(await getCartSnapshot()).toEqual({});
});
