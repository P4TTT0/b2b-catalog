import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { saveProductVariants } from "./variantActions";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  product: vi.fn(),
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.product }) }),
    }),
    rpc: mocks.rpc,
  }),
}));

const variants = [
  { id: "b", name: " Azul ", soldOut: true },
  { id: "a", name: "Rojo", soldOut: false },
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.product.mockResolvedValue({ data: { id: "p1" }, error: null });
  mocks.rpc.mockResolvedValue({ error: null });
});

test("a save sends the whole list in order, with trimmed names, and the deleted ones", async () => {
  const result = await saveProductVariants("41210", variants, ["c"]);

  expect(result.ok).toBe(true);
  expect(mocks.rpc).toHaveBeenCalledWith("save_product_variants", {
    p_product_id: "p1",
    p_ids: ["b", "a"],
    p_names: ["Azul", "Rojo"],
    p_sold_out: [true, false],
    p_removed: ["c"],
  });
  expect(mocks.revalidatePath).toHaveBeenCalled();
});

test.each([
  ["23505", "Ya hay una variante con ese nombre."],
  ["23514", "Escribí un nombre."],
])("the database's refusal %s says why", async (code, message) => {
  mocks.rpc.mockResolvedValue({ error: { code } });

  expect(await saveProductVariants("41210", variants, [])).toEqual({
    ok: false,
    message,
  });
});

test("an unknown product saves nothing", async () => {
  mocks.product.mockResolvedValue({ data: null, error: null });

  expect((await saveProductVariants("nope", variants, [])).ok).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("only the admin saves variants", async () => {
  mocks.viewer = { kind: "guest" };

  expect((await saveProductVariants("41210", variants, [])).ok).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
