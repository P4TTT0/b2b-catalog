import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { getAccountSummary } from "./accountSummary";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "guest" } as Viewer,
  getCart: vi.fn(),
  gte: vi.fn(),
  today: { count: 0, error: null } as { count: number | null; error: unknown },
  latest: { data: [], error: null } as { data: unknown[]; error: unknown },
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("@/orders/cart", () => ({ getCart: mocks.getCart }));
vi.mock("@/orders/totals", () => ({
  cartTotals: () => ({ net: 98400, total: 119064 }),
}));
vi.mock("@/orders/sentOrders", () => ({
  getOrderList: async () => ({ orders: [] }),
}));
vi.mock("@/settings/siteSettings", () => ({
  getSiteSettings: async () => ({ minOrderNet: 130000 }),
}));
vi.mock("@/app/admin/adminClients", () => ({ getPendingCount: async () => 3 }));
vi.mock("@/app/admin/catalogo/catalogTabCounts", () => ({
  getCatalogTabCounts: async () => ({ unfiled: 48 }),
}));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => ({
      select: () => ({
        gte: (column: string, value: string) => {
          mocks.gte(column, value);
          return Promise.resolve(mocks.today);
        },
        order: () => ({ limit: () => Promise.resolve(mocks.latest) }),
      }),
    }),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCart.mockResolvedValue([{}, {}, {}]);
  mocks.today = { count: 0, error: null };
  mocks.latest = { data: [], error: null };
});
afterEach(() => {
  vi.useRealTimers();
});

const client = (
  status: "pending" | "approved" | "blocked",
  minimumRequired = true,
): Viewer => ({
  kind: "user",
  client: { status, businessName: "Librería Sol", minimumRequired },
});

test.each<[string, Viewer]>([
  ["a guest", { kind: "guest" }],
  ["a user without a client row", { kind: "user", client: null }],
  ["a pending client", client("pending")],
  ["a blocked client", client("blocked")],
])("%s gets nothing, and nothing is read", async (_, viewer) => {
  mocks.viewer = viewer;

  expect(await getAccountSummary()).toBeNull();
  expect(mocks.getCart).not.toHaveBeenCalled();
  expect(mocks.gte).not.toHaveBeenCalled();
});

test("an approved client gets the order being built against the minimum", async () => {
  mocks.viewer = client("approved");

  expect(await getAccountSummary()).toEqual({
    kind: "client",
    cart: { products: 3, net: 98400, total: 119064 },
    minOrderNet: 130000,
    lastOrder: null,
  });
});

test("a client without a required minimum gets none", async () => {
  mocks.viewer = client("approved", false);

  expect(await getAccountSummary()).toMatchObject({
    kind: "client",
    minOrderNet: 0,
  });
});

// 01:30 UTC of December 4 is still 22:30 of December 3 in Argentina.
test.each([
  ["2026-12-04T01:30:00Z", "2026-12-03T03:00:00.000Z"],
  ["2026-12-04T02:59:00Z", "2026-12-03T03:00:00.000Z"],
  ["2026-12-04T03:00:00Z", "2026-12-04T03:00:00.000Z"],
])(
  "at %s the admin's orders of today start at %s",
  async (now, startOfToday) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
    mocks.viewer = { kind: "admin" };
    mocks.today = { count: 5, error: null };
    mocks.latest = {
      data: [{ created_at: "2026-12-03T23:00:00Z" }],
      error: null,
    };

    expect(await getAccountSummary()).toEqual({
      kind: "admin",
      pendingClients: 3,
      unfiled: 48,
      ordersToday: 5,
      lastOrderAt: "2026-12-03T23:00:00Z",
      minOrderNet: 130000,
    });
    expect(mocks.gte).toHaveBeenCalledWith("created_at", startOfToday);
  },
);

test("a failed orders query fails the admin's summary, so the panel shows the error", async () => {
  mocks.viewer = { kind: "admin" };
  mocks.today = { count: null, error: { code: "XX000" } };

  await expect(getAccountSummary()).rejects.toEqual({ code: "XX000" });
});
