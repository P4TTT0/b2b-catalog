import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import {
  createCategory,
  deleteCategory,
  renameCategory,
  reorderCategories,
  setCategoryStyle,
} from "./actions";

const NEW_ID = "00000000-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  siblings: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  deleteRow: vi.fn(),
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

// The level is read with .select().eq()/.is(), awaited as it is.
const level = () => ({
  eq: () => mocks.siblings(),
  is: () => mocks.siblings(),
});
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => ({
      select: level,
      insert: mocks.insert,
      update: (values: unknown) => ({
        eq: () => ({
          select: () => mocks.update(values),
          is: () => ({ select: () => mocks.update(values) }),
        }),
      }),
      delete: () => ({ eq: () => ({ select: mocks.deleteRow }) }),
    }),
    rpc: mocks.rpc,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.siblings.mockResolvedValue({
    data: [{ position: 2 }, { position: 5 }],
    error: null,
  });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.update.mockResolvedValue({ data: [{ id: "c1" }], error: null });
  mocks.deleteRow.mockResolvedValue({ data: [{ id: "c1" }], error: null });
  mocks.rpc.mockResolvedValue({ error: null });
});

test("a new category goes at the end of its level with a slug from its name", async () => {
  const result = await createCategory("  Papelería útil ", "top", NEW_ID);

  expect(result.ok).toBe(true);
  expect(mocks.insert).toHaveBeenCalledWith({
    id: NEW_ID,
    name: "Papelería útil",
    slug: "papeleria-util",
    parent_id: "top",
    position: 6,
  });
});

test("an id that is not a uuid is refused", async () => {
  const result = await createCategory("Mochilas", null, "not-a-uuid");

  expect(result.ok).toBe(false);
  expect(mocks.insert).not.toHaveBeenCalled();
});

test("a clash on the id stops at once instead of trying other slugs", async () => {
  mocks.insert.mockResolvedValue({
    error: {
      code: "23505",
      message:
        'duplicate key value violates unique constraint "categories_pkey"',
    },
  });

  const result = await createCategory("Mochilas", null, NEW_ID);

  expect(result.ok).toBe(false);
  expect(mocks.insert).toHaveBeenCalledTimes(1);
});

test("a taken slug is retried with -2", async () => {
  mocks.insert
    .mockResolvedValueOnce({ error: { code: "23505" } })
    .mockResolvedValueOnce({ error: null });

  const result = await createCategory("Mochilas", null, NEW_ID);

  expect(result.ok).toBe(true);
  expect(mocks.insert.mock.calls.map(([row]) => row.slug)).toEqual([
    "mochilas",
    "mochilas-2",
  ]);
});

test("a blank name is refused before touching the database", async () => {
  const result = await createCategory("  ", null, NEW_ID);

  expect(result.ok).toBe(false);
  expect(mocks.insert).not.toHaveBeenCalled();
});

test("renaming changes the name and never the slug", async () => {
  const result = await renameCategory("c1", " Útiles ");

  expect(result.ok).toBe(true);
  expect(mocks.update).toHaveBeenCalledWith({ name: "Útiles" });
});

test("a top-level category takes an icon and a color from the catalog", async () => {
  const result = await setCategoryStyle("c1", { icon: "gift", accent: "pink" });

  expect(result.ok).toBe(true);
  expect(mocks.update).toHaveBeenCalledWith({ icon: "gift", accent: "pink" });
});

test("one of the two can change alone", async () => {
  await setCategoryStyle("c1", { accent: "aqua" });

  expect(mocks.update).toHaveBeenCalledWith({ accent: "aqua" });
});

test.each([
  ["an icon outside the catalog", { icon: "skull" }],
  ["a color outside the catalog", { accent: "red" }],
  ["an inherited property name", { icon: "toString" }],
  ["nothing to change", {}],
])("%s is refused before reaching the database", async (_name, style) => {
  const result = await setCategoryStyle("c1", style);

  expect(result.ok).toBe(false);
  expect(mocks.update).not.toHaveBeenCalled();
});

test("styling a subcategory or an unknown category says it was not found", async () => {
  mocks.update.mockResolvedValue({ data: [], error: null });

  expect((await setCategoryStyle("sub", { icon: "gift" })).ok).toBe(false);
});

test("deleting a category that is still used says why", async () => {
  mocks.deleteRow.mockResolvedValue({ data: null, error: { code: "23503" } });

  const result = await deleteCategory("c1");

  expect(result.ok).toBe(false);
  expect(result.message).toMatch(/No se puede borrar/);
});

test("deleting an unknown category says so", async () => {
  mocks.deleteRow.mockResolvedValue({ data: [], error: null });

  expect((await deleteCategory("nope")).ok).toBe(false);
});

test("reordering sends the level and the ids to the database function", async () => {
  const result = await reorderCategories(null, ["b", "a"]);

  expect(result.ok).toBe(true);
  expect(mocks.rpc).toHaveBeenCalledWith("set_category_order", {
    p_parent_id: null,
    p_category_ids: ["b", "a"],
  });
});

test("a list that no longer matches asks to reload", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "23514" } });

  const result = await reorderCategories("top", ["a"]);

  expect(result.ok).toBe(false);
  expect(result.message).toMatch(/Recargá/);
});

test("any other reorder failure is a generic failure", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "42501" } });

  const result = await reorderCategories(null, ["a"]);

  expect(result.ok).toBe(false);
  expect(result.message).not.toMatch(/Recargá/);
});

test.each([
  ["create", () => createCategory("Mochilas", null, NEW_ID)],
  ["rename", () => renameCategory("c1", "Otro")],
  ["delete", () => deleteCategory("c1")],
  ["reorder", () => reorderCategories(null, ["a"])],
  ["style", () => setCategoryStyle("c1", { icon: "gift" })],
])("%s is refused to anyone but the admin", async (_name, call) => {
  mocks.viewer = { kind: "guest" };

  const result = await call();

  expect(result.ok).toBe(false);
  expect(mocks.insert).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.deleteRow).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
