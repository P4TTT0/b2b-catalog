import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { addToCart, clearCart, removeLine, setLineQuantity } from "./actions";

const approved: Viewer = {
  kind: "user",
  client: {
    status: "approved",
    businessName: "Librería Sol",
    minimumRequired: false,
  },
};

const mocks = vi.hoisted(() => ({
  viewer: null as unknown as Viewer,
  result: { error: null } as { error: unknown },
  calls: [] as string[],
  revalidatePath: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
// Every write ends in a thenable that records what ran and answers with mocks.result.
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => {
    const done = (call: string) => {
      mocks.calls.push(call);
      return Promise.resolve(mocks.result);
    };
    return {
      rpc: (name: string, args: object) =>
        done(`${name} ${JSON.stringify(args)}`),
      from: (table: string) => ({
        update: (values: object) => ({
          eq: (_: string, id: string) =>
            done(`update ${table} ${id} ${JSON.stringify(values)}`),
        }),
        delete: () => ({
          eq: (_: string, id: string) => done(`delete ${table} ${id}`),
          not: () => done(`delete ${table} all`),
        }),
      }),
    };
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = approved;
  mocks.result = { error: null };
  mocks.calls = [];
});

test("an approved client adds several variants in one call, and the cart page refreshes", async () => {
  expect(
    await addToCart("00850", [
      { variant: "Rojo", quantity: 12 },
      { variant: "Azul", quantity: 6 },
    ]),
  ).toEqual({ ok: true });
  expect(mocks.calls).toEqual([
    'add_to_cart_lines {"p_code":"00850","p_lines":[{"variant":"Rojo","quantity":12},{"variant":"Azul","quantity":6}]}',
  ]);
  expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
});

test("a failing line fails the whole call", async () => {
  mocks.result = { error: { code: "23514", message: "Sold out" } };
  expect(
    await addToCart("00850", [
      { variant: "Rojo", quantity: 6 },
      { variant: "Azul", quantity: 6 },
    ]),
  ).toEqual({ ok: false, message: "Este producto está agotado." });
  expect(mocks.calls).toHaveLength(1);
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});

test.each([
  ["not an array", "Rojo"],
  ["empty", []],
  [
    "too long",
    Array.from({ length: 51 }, () => ({ variant: null, quantity: 6 })),
  ],
])("lines that are %s never reach the database", async (_, lines) => {
  expect(await addToCart("00850", lines as never)).toEqual({
    ok: false,
    message: "No pudimos actualizar tu pedido. Probá de nuevo en unos minutos.",
  });
  expect(mocks.calls).toEqual([]);
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});

test("an approved client changes, removes and clears lines", async () => {
  await setLineQuantity("line-1", 24);
  await removeLine("line-2");
  await clearCart();
  expect(mocks.calls).toEqual([
    'update cart_items line-1 {"quantity":24}',
    "delete cart_items line-2",
    "delete cart_items all",
  ]);
});

test.each<[string, Viewer]>([
  ["a guest", { kind: "guest" }],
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
  [
    "a blocked client",
    {
      kind: "user",
      client: {
        status: "blocked",
        businessName: "Sol",
        minimumRequired: false,
      },
    },
  ],
  ["a user without a client row", { kind: "user", client: null }],
])("%s cannot touch a cart", async (_, viewer) => {
  mocks.viewer = viewer;
  expect(await addToCart("00850", [{ variant: null, quantity: 6 }])).toEqual({
    ok: false,
    message: "Ingresá con una cuenta aprobada para armar tu pedido.",
  });
  expect(mocks.calls).toEqual([]);
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});

test.each([
  [
    { code: "P0002", message: "Product not available" },
    "Este producto ya no está disponible.",
  ],
  [{ code: "23514", message: "Sold out" }, "Este producto está agotado."],
  [
    {
      code: "23514",
      message: "The quantity must be the minimum plus whole steps",
    },
    "Revisá la cantidad: respetá el mínimo y de a cuánto se vende.",
  ],
  [
    { code: "23514", message: "The product needs a variant" },
    "Elegí una variante de este producto.",
  ],
  [
    { code: "23514", message: "The variant is not one of the product's" },
    "Elegí una variante de este producto.",
  ],
  [
    { code: "XX000", message: "boom" },
    "No pudimos actualizar tu pedido. Probá de nuevo en unos minutos.",
  ],
])("a database error %j reads as %s", async (error, message) => {
  mocks.result = { error };
  expect(await addToCart("00850", [{ variant: null, quantity: 6 }])).toEqual({
    ok: false,
    message,
  });
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});
