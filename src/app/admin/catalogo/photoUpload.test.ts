import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { appendProductPhotos, discardPhotoFiles } from "./photoActions";
import { MAX_PHOTOS } from "./photoCount";
import { resizeToJpeg } from "./photoResize";
import { addPhotos, uploadPhotos, type PhotoToUpload } from "./photoUpload";

vi.mock("./photoActions", () => ({
  appendProductPhotos: vi.fn(),
  discardPhotoFiles: vi.fn(),
}));
vi.mock("./photoResize", async (original) => ({
  ...(await original<typeof import("./photoResize")>()),
  resizeToJpeg: vi.fn(),
}));

const image = (name: string, type = "image/png") =>
  new File(["x"], name, { type });
const images = (count: number) =>
  Array.from({ length: count }, (_, index) => image(`${index}.png`));
const send = vi.fn<typeof fetch>();

beforeEach(() => {
  send.mockReset();
  send.mockImplementation(async () =>
    Response.json({ ok: true, path: "41210/x.jpg" }),
  );
  vi.stubGlobal("fetch", send);
  vi.mocked(appendProductPhotos).mockReset();
  vi.mocked(appendProductPhotos).mockResolvedValue({ ok: true, message: "" });
  vi.mocked(discardPhotoFiles).mockReset();
  vi.mocked(discardPhotoFiles).mockResolvedValue();
  vi.mocked(resizeToJpeg).mockReset();
  vi.mocked(resizeToJpeg).mockResolvedValue(new Blob(["j"]));
});
afterEach(() => vi.unstubAllGlobals());

test("every image is resized and uploaded for the product", async () => {
  const { result } = await uploadPhotos(
    "41210",
    [image("a.png"), image("b.webp", "image/webp")],
    0,
  );

  expect(result).toEqual({ ok: true, message: "Subimos 2 fotos." });
  expect(send).toHaveBeenCalledTimes(2);
  const body = send.mock.calls[0][1]?.body as FormData;
  expect(body.get("code")).toBe("41210");
});

test("five photos go up at once, and each one that ends lets the next one start", async () => {
  const answers: (() => void)[] = [];
  send.mockImplementation(
    () =>
      new Promise((resolve) => {
        const path = `41210/${answers.length}.jpg`;
        answers.push(() => resolve(Response.json({ ok: true, path })));
      }),
  );
  let queued: PhotoToUpload[] = [];
  const onDone = vi.fn();
  const batch = uploadPhotos("41210", images(7), 0, {
    onQueued: (photos) => {
      queued = photos;
    },
    isStopped: () => false,
    onUploading: vi.fn(),
    onDone,
    onFailed: vi.fn(),
  });

  expect(queued).toHaveLength(7);
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(5));

  // The third one ends first: it is told at once, and the sixth takes its place.
  answers[2]();
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(6));
  expect(onDone).toHaveBeenCalledWith(queued[2].id, "41210/2.jpg");
  expect(onDone).toHaveBeenCalledTimes(1);

  answers[0]();
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(7));
  answers.forEach((answer) => answer());
  const { photos } = await batch;

  // Whatever the order they ended in, they keep the one they were picked in.
  expect(photos.map((photo) => photo.id)).toEqual(
    queued.map((photo) => photo.id),
  );
});

test("it stops at the photo limit and says what was left out", async () => {
  const { result } = await uploadPhotos("41210", images(4), MAX_PHOTOS - 2);

  expect(send).toHaveBeenCalledTimes(2);
  expect(result.ok).toBe(true);
  expect(result.message).toContain("Subimos 2 fotos.");
  expect(result.message).toContain(`${MAX_PHOTOS} como máximo`);
});

test("at the photo limit nothing is sent", async () => {
  const { result } = await uploadPhotos("41210", [image("a.png")], MAX_PHOTOS);

  expect(result.ok).toBe(false);
  expect(send).not.toHaveBeenCalled();
});

test("files that are not images are ignored", async () => {
  const { result } = await uploadPhotos(
    "41210",
    [image("a.pdf", "application/pdf")],
    0,
  );

  expect(result.ok).toBe(false);
  expect(send).not.toHaveBeenCalled();
});

test("an unreadable image is reported and keeps what was uploaded", async () => {
  vi.mocked(resizeToJpeg)
    .mockResolvedValueOnce(new Blob(["j"]))
    .mockRejectedValueOnce(new Error("bad"));

  const { result } = await uploadPhotos(
    "41210",
    [image("a.png"), image("b.png")],
    0,
  );

  expect(result.ok).toBe(false);
  expect(result.message).toBe("Subimos 1 foto. No pudimos leer la foto b.png.");
});

test("after a failure no more photos are sent", async () => {
  send.mockImplementation(async () =>
    Response.json({ ok: false, message: "No tenés permiso para hacer esto." }),
  );

  const { result } = await uploadPhotos("41210", images(12), 0);

  expect(result).toEqual({
    ok: false,
    message: "No tenés permiso para hacer esto.",
  });
  expect(send).toHaveBeenCalledTimes(5);
});

test.each([
  ["no connection", () => Promise.reject(new TypeError("offline"))],
  ["an error page", async () => new Response("<html>", { status: 500 })],
])("%s asks to check the connection", async (_name, answer) => {
  send.mockImplementation(answer);

  const { result } = await uploadPhotos("41210", [image("a.png")], 0);

  expect(result.ok).toBe(false);
  expect(result.message).toContain("Revisá la conexión");
});

test("a drop on the table saves the photos as soon as they are up", async () => {
  const result = await addPhotos("41210", images(2), 0);

  expect(result).toEqual({ ok: true, message: "Subimos 2 fotos." });
  expect(vi.mocked(appendProductPhotos).mock.calls[0][1]).toHaveLength(2);
});

test("when the photos of a drop cannot be saved their files are removed", async () => {
  vi.mocked(appendProductPhotos).mockResolvedValue({
    ok: false,
    message: "No pudimos guardar las fotos.",
  });

  const result = await addPhotos("41210", images(1), 0);

  expect(result.ok).toBe(false);
  expect(discardPhotoFiles).toHaveBeenCalledWith(["41210/x.jpg"]);
});

test("without an answer to the save the files stay: the photos may be saved", async () => {
  vi.mocked(appendProductPhotos).mockRejectedValue(new Error("offline"));

  const result = await addPhotos("41210", images(1), 0);

  expect(result.ok).toBe(false);
  expect(discardPhotoFiles).not.toHaveBeenCalled();
});

test("a batch nobody waits for sends no more photos", async () => {
  let stopped = false;
  send.mockImplementation(async () => {
    stopped = true;
    return Response.json({ ok: true, path: "41210/x.jpg" });
  });

  await uploadPhotos("41210", images(12), 0, {
    isStopped: () => stopped,
    onQueued: vi.fn(),
    onUploading: vi.fn(),
    onDone: vi.fn(),
    onFailed: vi.fn(),
  });

  expect(send).toHaveBeenCalledTimes(5);
});
