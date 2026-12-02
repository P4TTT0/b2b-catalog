import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { assignCategory, markSoldOut } from "./actions";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  found: vi.fn(),
  updateIn: vi.fn(),
  update: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

// select().in().overrideTypes() reads the products with their variants; update().in().select() writes them.
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => ({
      select: () => ({ in: () => ({ overrideTypes: mocks.found }) }),
      update: (values: unknown) => ({
        in: (column: string, list: string[]) => ({
          select: () => mocks.updateIn(values, column, list),
        }),
      }),
    }),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
});

test("assignCategory files every product under the category in one write and refreshes", async () => {
  mocks.updateIn.mockResolvedValue({
    data: [{ id: "1" }, { id: "2" }],
    error: null,
  });

  const result = await assignCategory(["A1", "B2", "A1"], "c-biromes");

  expect(mocks.updateIn).toHaveBeenCalledWith(
    { category_id: "c-biromes" },
    "code",
    ["A1", "B2"],
  );
  expect(result).toEqual({
    ok: true,
    message: "Asignamos la categoría a 2 productos.",
  });
  expect(mocks.revalidatePath).toHaveBeenCalledWith(
    "/admin/catalogo",
    "layout",
  );
});

test("assignCategory refuses anyone but the admin, and writes nothing", async () => {
  mocks.viewer = { kind: "guest" };

  expect((await assignCategory(["A1"], "c-biromes")).ok).toBe(false);
  expect(mocks.updateIn).not.toHaveBeenCalled();
});

test("assignCategory refuses an empty selection or a missing category", async () => {
  expect((await assignCategory([], "c-biromes")).ok).toBe(false);
  expect((await assignCategory(["A1"], "")).ok).toBe(false);
  expect(mocks.updateIn).not.toHaveBeenCalled();
});

test("assignCategory explains a category that no longer exists", async () => {
  mocks.updateIn.mockResolvedValue({ data: null, error: { code: "23503" } });

  expect(await assignCategory(["A1"], "gone")).toEqual({
    ok: false,
    message: "Esa categoría ya no existe. Recargá la página.",
  });
});

test("assignCategory reports rows the admin policy hid as not saved", async () => {
  mocks.updateIn.mockResolvedValue({ data: [], error: null });

  expect((await assignCategory(["A1"], "c-biromes")).ok).toBe(false);
});

test("markSoldOut marks the products without variants and says how many it skipped", async () => {
  mocks.found.mockResolvedValue({
    data: [
      { id: "1", code: "A1", variants: [] },
      { id: "2", code: "B2", variants: [{ id: "v" }] },
      { id: "3", code: "C3", variants: [{ id: "w" }] },
    ],
    error: null,
  });
  mocks.updateIn.mockResolvedValue({ data: [{ id: "1" }], error: null });

  const result = await markSoldOut(["A1", "B2", "C3"]);

  expect(mocks.updateIn).toHaveBeenCalledWith({ is_sold_out: true }, "id", [
    "1",
  ]);
  expect(result).toEqual({
    ok: true,
    warning: true,
    message:
      "Marcamos como agotados 1 producto. 2 productos con variantes no se marcaron: se marcan desde sus variantes.",
  });
});

test("markSoldOut with only variant products writes nothing and explains why", async () => {
  mocks.found.mockResolvedValue({
    data: [{ id: "2", code: "B2", variants: [{ id: "v" }] }],
    error: null,
  });

  const result = await markSoldOut(["B2"]);

  expect(mocks.updateIn).not.toHaveBeenCalled();
  expect(result.message).toBe(
    "1 producto con variantes no se marcó: se marcan desde sus variantes.",
  );
});

test("markSoldOut without skips only says what it marked", async () => {
  mocks.found.mockResolvedValue({
    data: [{ id: "1", code: "A1", variants: [] }],
    error: null,
  });
  mocks.updateIn.mockResolvedValue({ data: [{ id: "1" }], error: null });

  expect(await markSoldOut(["A1"])).toEqual({
    ok: true,
    message: "Marcamos como agotados 1 producto.",
  });
});

test("markSoldOut refuses anyone but the admin and reports a failure without throwing", async () => {
  mocks.viewer = { kind: "guest" };
  expect((await markSoldOut(["A1"])).ok).toBe(false);
  expect(mocks.found).not.toHaveBeenCalled();

  mocks.viewer = { kind: "admin" };
  mocks.found.mockResolvedValue({ data: null, error: { code: "XX000" } });
  expect((await markSoldOut(["A1"])).ok).toBe(false);
});
