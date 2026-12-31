import { beforeEach, expect, test, vi } from "vitest";

import { addProductImage } from "./photoActions";
import { MAX_PHOTOS } from "./photoCount";
import { resizeToJpeg } from "./photoResize";
import { uploadPhotos } from "./photoUpload";

vi.mock("./photoActions", () => ({ addProductImage: vi.fn() }));
vi.mock("./photoResize", async (original) => ({
  ...(await original<typeof import("./photoResize")>()),
  resizeToJpeg: vi.fn(),
}));

const image = (name: string, type = "image/png") =>
  new File(["x"], name, { type });

beforeEach(() => {
  vi.mocked(addProductImage).mockReset();
  vi.mocked(addProductImage).mockResolvedValue({ ok: true, message: "" });
  vi.mocked(resizeToJpeg).mockReset();
  vi.mocked(resizeToJpeg).mockResolvedValue(new Blob(["j"]));
});

test("every image is resized and uploaded in order", async () => {
  const result = await uploadPhotos(
    "41210",
    [image("a.png"), image("b.webp", "image/webp")],
    0,
  );

  expect(result).toEqual({ ok: true, message: "Subimos 2 fotos." });
  expect(addProductImage).toHaveBeenCalledTimes(2);
  expect(vi.mocked(addProductImage).mock.calls[0][0]).toBe("41210");
});

test("it stops at the photo limit and says what was left out", async () => {
  const files = [1, 2, 3, 4].map((n) => image(`${n}.png`));

  const result = await uploadPhotos("41210", files, MAX_PHOTOS - 2);

  expect(addProductImage).toHaveBeenCalledTimes(2);
  expect(result.ok).toBe(true);
  expect(result.message).toContain("Subimos 2 fotos.");
  expect(result.message).toContain(`${MAX_PHOTOS} como máximo`);
});

test("at the photo limit nothing is sent", async () => {
  const result = await uploadPhotos("41210", [image("a.png")], MAX_PHOTOS);

  expect(result.ok).toBe(false);
  expect(addProductImage).not.toHaveBeenCalled();
});

test("files that are not images are ignored", async () => {
  const result = await uploadPhotos(
    "41210",
    [image("a.pdf", "application/pdf")],
    0,
  );

  expect(result.ok).toBe(false);
  expect(addProductImage).not.toHaveBeenCalled();
});

test("an unreadable image stops the batch and keeps what was already uploaded", async () => {
  vi.mocked(resizeToJpeg)
    .mockResolvedValueOnce(new Blob(["j"]))
    .mockRejectedValueOnce(new Error("bad"));

  const result = await uploadPhotos(
    "41210",
    [image("a.png"), image("b.png")],
    0,
  );

  expect(result.ok).toBe(false);
  expect(result.message).toBe("Subimos 1 foto. No pudimos leer la foto b.png.");
});

test("the server's refusal is shown as it came", async () => {
  vi.mocked(addProductImage).mockResolvedValue({
    ok: false,
    message: "No tenés permiso para hacer esto.",
  });

  const result = await uploadPhotos("41210", [image("a.png")], 0);

  expect(result).toEqual({
    ok: false,
    message: "No tenés permiso para hacer esto.",
  });
});
