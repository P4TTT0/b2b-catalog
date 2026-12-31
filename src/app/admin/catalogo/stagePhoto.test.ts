import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { stagePhoto } from "./stagePhoto";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  product: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.product }) }),
    }),
    storage: { from: () => ({ upload: mocks.upload }) },
  }),
}));

function photo({ size = 1000, type = "image/jpeg" } = {}) {
  const data = new FormData();
  data.set("code", "41210");
  data.set("file", new File([new Uint8Array(size)], "a.jpg", { type }));
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.product.mockResolvedValue({ data: { id: "p1" }, error: null });
  mocks.upload.mockResolvedValue({ error: null });
});

test("a photo goes up under the product's code and answers where it is", async () => {
  const result = await stagePhoto(photo());

  const [path, , options] = mocks.upload.mock.calls[0];
  expect(path).toMatch(/^41210\/[0-9a-f-]{36}\.jpg$/);
  expect(options).toEqual({ contentType: "image/jpeg" });
  expect(result).toEqual({ ok: true, path });
});

test.each([
  ["a PNG", photo({ type: "image/png" })],
  ["an oversized file", photo({ size: 1_000_001 })],
  ["an empty file", photo({ size: 0 })],
  ["an empty request", new FormData()],
])("%s is refused before touching storage", async (_name, data) => {
  expect((await stagePhoto(data)).ok).toBe(false);
  expect(mocks.upload).not.toHaveBeenCalled();
});

test("an unknown product gets nothing", async () => {
  mocks.product.mockResolvedValue({ data: null, error: null });

  expect((await stagePhoto(photo())).ok).toBe(false);
  expect(mocks.upload).not.toHaveBeenCalled();
});

test("a failed upload is reported", async () => {
  mocks.upload.mockResolvedValue({ error: { message: "boom" } });

  expect((await stagePhoto(photo())).ok).toBe(false);
});

test("only the admin uploads photos", async () => {
  mocks.viewer = { kind: "guest" };

  expect((await stagePhoto(photo())).ok).toBe(false);
  expect(mocks.upload).not.toHaveBeenCalled();
});
