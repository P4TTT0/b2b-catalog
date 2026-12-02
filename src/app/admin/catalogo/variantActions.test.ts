import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import {
  addVariant,
  deleteVariant,
  renameVariant,
  reorderVariants,
  setVariantSoldOut,
} from "./variantActions";

const NEW_ID = "00000000-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  product: vi.fn(),
  insert: vi.fn(),
  taken: vi.fn(),
  update: vi.fn(),
  deleteRow: vi.fn(),
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

function table(name: string) {
  if (name === "products") {
    return { select: () => ({ eq: () => ({ maybeSingle: mocks.product }) }) };
  }
  return {
    select: () => ({ eq: mocks.taken }),
    insert: mocks.insert,
    update: (values: unknown) => ({
      eq: () => ({ select: () => mocks.update(values) }),
    }),
    delete: () => ({ eq: () => ({ select: mocks.deleteRow }) }),
  };
}
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({ from: table, rpc: mocks.rpc }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.product.mockResolvedValue({
    data: {
      id: "p1",
      is_sold_out: false,
      variants: [{ position: 1 }, { position: 4 }],
    },
    error: null,
  });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.taken.mockResolvedValue({
    data: [
      { id: "a", position: 1 },
      { id: "b", position: 2 },
    ],
    error: null,
  });
  mocks.update.mockResolvedValue({ data: [{ id: "v1" }], error: null });
  mocks.deleteRow.mockResolvedValue({ data: [{ id: "v1" }], error: null });
  mocks.rpc.mockResolvedValue({ error: null });
});

test("a new variant goes at the end, with a trimmed name", async () => {
  const result = await addVariant("41210", "  Rojo ", NEW_ID);

  expect(result.ok).toBe(true);
  expect(mocks.insert).toHaveBeenCalledWith({
    id: NEW_ID,
    product_id: "p1",
    name: "Rojo",
    is_sold_out: false,
    position: 5,
  });
  expect(mocks.revalidatePath).toHaveBeenCalled();
});

test("the first variant of a sold-out product starts sold out", async () => {
  mocks.product.mockResolvedValue({
    data: { id: "p1", is_sold_out: true, variants: [] },
    error: null,
  });

  await addVariant("41210", "Rojo", NEW_ID);

  expect(mocks.insert).toHaveBeenCalledWith(
    expect.objectContaining({ is_sold_out: true, position: 1 }),
  );
});

test("a blank name is refused without touching the database", async () => {
  const result = await addVariant("41210", "   ", NEW_ID);

  expect(result.ok).toBe(false);
  expect(mocks.insert).not.toHaveBeenCalled();
});

test("a repeated name says so", async () => {
  mocks.insert.mockResolvedValue({ error: { code: "23505" } });

  const result = await addVariant("41210", "Rojo", NEW_ID);

  expect(result).toEqual({
    ok: false,
    message: "Ya hay una variante con ese nombre.",
  });
});

test("renaming trims the name and a repeated one is refused", async () => {
  await renameVariant("v1", " Azul ");
  expect(mocks.update).toHaveBeenCalledWith({ name: "Azul" });

  mocks.update.mockResolvedValue({ data: null, error: { code: "23505" } });
  const result = await renameVariant("v1", "Rojo");
  expect(result.ok).toBe(false);
});

test("sold out is saved per variant", async () => {
  const result = await setVariantSoldOut("v1", true);

  expect(result.ok).toBe(true);
  expect(mocks.update).toHaveBeenCalledWith({ is_sold_out: true });
});

test("deleting an unknown variant says so", async () => {
  mocks.deleteRow.mockResolvedValue({ data: [], error: null });

  const result = await deleteVariant("nope");

  expect(result.ok).toBe(false);
});

test("reordering sends the ids to the database function", async () => {
  const result = await reorderVariants("41210", ["b", "a"]);

  expect(result.ok).toBe(true);
  expect(mocks.rpc).toHaveBeenCalledWith("set_variant_order", {
    p_product_id: "p1",
    p_variant_ids: ["b", "a"],
  });
});

test("variants added or deleted while the order changed do not make it fail", async () => {
  mocks.taken.mockResolvedValue({
    data: [
      { id: "a", position: 1 },
      { id: "b", position: 2 },
      { id: "new", position: 3 },
    ],
    error: null,
  });

  await reorderVariants("41210", ["b", "gone", "a"]);

  expect(mocks.rpc).toHaveBeenCalledWith("set_variant_order", {
    p_product_id: "p1",
    p_variant_ids: ["b", "a", "new"],
  });
});

test("an id that is not a uuid is refused", async () => {
  const result = await addVariant("41210", "Rojo", "not-a-uuid");

  expect(result.ok).toBe(false);
  expect(mocks.insert).not.toHaveBeenCalled();
});

test("a clash on the id is a generic failure, not a repeated name", async () => {
  mocks.insert.mockResolvedValue({
    error: {
      code: "23505",
      message: 'duplicate key value violates unique constraint "variants_pkey"',
    },
  });

  const result = await addVariant("41210", "Rojo", NEW_ID);

  expect(result.ok).toBe(false);
  expect(result.message).not.toMatch(/Ya hay una variante/);
});

test("a list that no longer matches asks to reload", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "23514" } });

  const result = await reorderVariants("41210", ["a"]);

  expect(result.ok).toBe(false);
  expect(result.message).toMatch(/Recargá/);
});

test("any other reorder failure is a generic failure", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "42501" } });

  const result = await reorderVariants("41210", ["a"]);

  expect(result.ok).toBe(false);
  expect(result.message).not.toMatch(/Recargá/);
});

test.each([
  ["add", () => addVariant("41210", "Rojo", NEW_ID)],
  ["rename", () => renameVariant("v1", "Rojo")],
  ["sold out", () => setVariantSoldOut("v1", true)],
  ["delete", () => deleteVariant("v1")],
  ["reorder", () => reorderVariants("41210", ["a"])],
])("%s is refused to anyone but the admin", async (_name, call) => {
  mocks.viewer = { kind: "guest" };

  const result = await call();

  expect(result.ok).toBe(false);
  expect(mocks.insert).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.deleteRow).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
