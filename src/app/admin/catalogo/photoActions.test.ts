import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import {
  addProductImage,
  deleteProductImage,
  reorderProductImages,
} from "./photoActions";
import { MAX_PHOTOS } from "./photoCount";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  product: vi.fn(),
  taken: vi.fn(),
  insert: vi.fn(),
  deleteRow: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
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
    delete: () => ({ eq: () => ({ select: mocks.deleteRow }) }),
  };
}
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: table,
    rpc: mocks.rpc,
    storage: {
      from: () => ({ upload: mocks.upload, remove: mocks.remove }),
    },
  }),
}));

const jpeg = (size = 1000, type = "image/jpeg") => {
  const data = new FormData();
  data.set("file", new File([new Uint8Array(size)], "a.jpg", { type }));
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.product.mockResolvedValue({ data: { id: "p1" }, error: null });
  mocks.taken.mockResolvedValue({ data: [], error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.deleteRow.mockResolvedValue({
    data: [{ path: "41210/x.jpg" }],
    error: null,
  });
  mocks.rpc.mockResolvedValue({ error: null });
});

test("a photo goes up under the product's code and takes the lowest free position", async () => {
  mocks.taken.mockResolvedValue({
    data: [{ position: 1 }, { position: 3 }],
    error: null,
  });

  const result = await addProductImage("41210", jpeg());

  expect(result.ok).toBe(true);
  const [path, , options] = mocks.upload.mock.calls[0];
  expect(path).toMatch(/^41210\/[0-9a-f-]{36}\.jpg$/);
  expect(options).toEqual({ contentType: "image/jpeg" });
  expect(mocks.insert).toHaveBeenCalledWith({
    product_id: "p1",
    path,
    position: 2,
  });
  expect(mocks.revalidatePath).toHaveBeenCalled();
});

test("at the photo limit nothing is uploaded", async () => {
  mocks.taken.mockResolvedValue({
    data: Array.from({ length: MAX_PHOTOS }, (_, index) => ({
      position: index + 1,
    })),
    error: null,
  });

  const result = await addProductImage("41210", jpeg());

  expect(result.ok).toBe(false);
  expect(mocks.upload).not.toHaveBeenCalled();
});

test.each([
  ["a PNG", jpeg(1000, "image/png")],
  ["an oversized file", jpeg(1_000_001)],
  ["an empty file", jpeg(0)],
  ["no file", new FormData()],
])("%s is refused before touching storage", async (_name, data) => {
  const result = await addProductImage("41210", data);

  expect(result.ok).toBe(false);
  expect(mocks.upload).not.toHaveBeenCalled();
});

test("when the row cannot be inserted the uploaded file is removed", async () => {
  mocks.insert.mockResolvedValue({ error: { code: "23505" } });

  const result = await addProductImage("41210", jpeg());

  expect(result.ok).toBe(false);
  expect(mocks.remove).toHaveBeenCalledWith([mocks.upload.mock.calls[0][0]]);
});

test("when the upload fails no row is written", async () => {
  mocks.upload.mockResolvedValue({ error: { message: "boom" } });

  const result = await addProductImage("41210", jpeg());

  expect(result.ok).toBe(false);
  expect(mocks.insert).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
});

test("an unknown product gets nothing", async () => {
  mocks.product.mockResolvedValue({ data: null, error: null });

  const result = await addProductImage("nope", jpeg());

  expect(result.ok).toBe(false);
  expect(mocks.upload).not.toHaveBeenCalled();
});

test("deleting removes the row and then its file", async () => {
  const result = await deleteProductImage("i1");

  expect(result.ok).toBe(true);
  expect(mocks.remove).toHaveBeenCalledWith(["41210/x.jpg"]);
});

test("deleting a photo that is not there removes no file", async () => {
  mocks.deleteRow.mockResolvedValue({ data: [], error: null });

  const result = await deleteProductImage("i1");

  expect(result.ok).toBe(false);
  expect(mocks.remove).not.toHaveBeenCalled();
});

test("reordering sends the ids in the new order", async () => {
  mocks.taken.mockResolvedValue({
    data: [
      { id: "a", position: 1 },
      { id: "b", position: 2 },
    ],
    error: null,
  });
  const result = await reorderProductImages("41210", ["b", "a"]);

  expect(result.ok).toBe(true);
  expect(mocks.rpc).toHaveBeenCalledWith("set_product_image_order", {
    p_product_id: "p1",
    p_image_ids: ["b", "a"],
  });
});

test("photos uploaded while the order changed go last, and deleted ones are dropped", async () => {
  mocks.taken.mockResolvedValue({
    data: [
      { id: "a", position: 1 },
      { id: "b", position: 2 },
      { id: "new", position: 3 },
    ],
    error: null,
  });

  await reorderProductImages("41210", ["b", "gone", "a"]);

  expect(mocks.rpc).toHaveBeenCalledWith("set_product_image_order", {
    p_product_id: "p1",
    p_image_ids: ["b", "a", "new"],
  });
});

test("a list that no longer matches the photos is refused with a message", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "23514" } });

  const result = await reorderProductImages("41210", ["a"]);

  expect(result.ok).toBe(false);
});

test.each([
  ["add", () => addProductImage("41210", jpeg())],
  ["delete", () => deleteProductImage("i1")],
  ["reorder", () => reorderProductImages("41210", ["a"])],
])("%s is for the admin only", async (_name, run) => {
  mocks.viewer = { kind: "guest" };

  const result = await run();

  expect(result.ok).toBe(false);
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.deleteRow).not.toHaveBeenCalled();
});
