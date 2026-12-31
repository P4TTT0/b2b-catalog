import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import {
  appendProductPhotos,
  discardPhotoFiles,
  saveProductPhotos,
} from "./photoActions";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  product: vi.fn(),
  used: vi.fn(),
  remove: vi.fn(),
  list: vi.fn(),
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: mocks.product }),
        in: mocks.used,
      }),
    }),
    rpc: mocks.rpc,
    storage: { from: () => ({ remove: mocks.remove, list: mocks.list }) },
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.product.mockResolvedValue({
    data: {
      id: "p1",
      product_images: [
        { id: "b", position: 2 },
        { id: "a", position: 1 },
      ],
    },
    error: null,
  });
  mocks.rpc.mockResolvedValue({ data: [], error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.used.mockResolvedValue({ data: [], error: null });
  mocks.list.mockResolvedValue({ data: [{ name: "new.jpg" }], error: null });
});

test("a save sends the photos in order with the new and the deleted ones, and removes the files of the deleted", async () => {
  mocks.rpc.mockResolvedValue({ data: ["41210/a.jpg"], error: null });

  const result = await saveProductPhotos(
    "41210",
    [{ id: "new", path: "41210/new.jpg" }, { id: "b" }],
    ["a"],
  );

  expect(result.ok).toBe(true);
  expect(mocks.rpc).toHaveBeenCalledWith("save_product_images", {
    p_product_id: "p1",
    p_ids: ["new", "b"],
    p_paths: ["41210/new.jpg", null],
    p_removed: ["a"],
  });
  expect(mocks.remove).toHaveBeenCalledWith(["41210/a.jpg"]);
  expect(mocks.revalidatePath).toHaveBeenCalled();
});

test("appended photos go after the ones the product has", async () => {
  await appendProductPhotos("41210", [{ id: "new", path: "41210/new.jpg" }]);

  expect(mocks.rpc).toHaveBeenCalledWith("save_product_images", {
    p_product_id: "p1",
    p_ids: ["a", "b", "new"],
    p_paths: [null, null, "41210/new.jpg"],
    p_removed: [],
  });
});

test("a file of another product is refused", async () => {
  const result = await saveProductPhotos(
    "41210",
    [{ id: "new", path: "50112/x.jpg" }],
    [],
  );

  expect(result.ok).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("a new photo whose file is gone is refused, so no photo shows broken", async () => {
  mocks.list.mockResolvedValue({ data: [], error: null });

  const result = await saveProductPhotos(
    "41210",
    [{ id: "new", path: "41210/new.jpg" }],
    [],
  );

  expect(result.ok).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("more photos than the limit are refused with the reason, and no file is removed", async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { code: "23514" } });

  const result = await saveProductPhotos("41210", [{ id: "a" }], ["b"]);

  expect(result).toMatchObject({
    ok: false,
    message: expect.stringContaining("30 fotos"),
  });
  expect(mocks.remove).not.toHaveBeenCalled();
});

test("discarding removes the files that no product uses", async () => {
  mocks.used.mockResolvedValue({
    data: [{ path: "41210/saved.jpg" }],
    error: null,
  });

  await discardPhotoFiles(["41210/saved.jpg", "41210/left.jpg"]);

  expect(mocks.remove).toHaveBeenCalledWith(["41210/left.jpg"]);
});

test("everything is for the admin only", async () => {
  mocks.viewer = { kind: "guest" };

  expect((await saveProductPhotos("41210", [], ["a"])).ok).toBe(false);
  expect((await appendProductPhotos("41210", [])).ok).toBe(false);
  await discardPhotoFiles(["41210/a.jpg"]);

  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
});
