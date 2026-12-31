import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { CatalogResult } from "./actions";
import { discardPhotoFiles, saveProductPhotos } from "./photoActions";
import { uploadPhotos } from "./photoUpload";
import { usePhotoDraft } from "./usePhotoDraft";

vi.mock("./photoActions", () => ({
  saveProductPhotos: vi.fn(),
  discardPhotoFiles: vi.fn(),
}));
vi.mock("./photoUpload", () => ({ uploadPhotos: vi.fn() }));
vi.mock("@/ui/ResultToast", () => ({ showResult: vi.fn() }));

const list = (...ids: string[]) => ids.map((id) => ({ id, url: `${id}.jpg` }));
const OK = { ok: true, message: "" };
const FAILED = { ok: false, message: "No." };

// Each test uses its own code: what a failed save leaves is kept by code.
function open(code: string, images = list("a", "b")) {
  const hook = renderHook(({ shown }) => usePhotoDraft(code, shown), {
    initialProps: { shown: images },
  });
  return {
    ...hook,
    now: () => hook.result.current,
    ids: () => hook.result.current.photos.map((photo) => photo.id),
    save: () => act(async () => hook.result.current.save((failure) => failure)),
    serve: (...ids: string[]) => hook.rerender({ shown: list(...ids) }),
  };
}

// The saves wait for the test to answer them, in the order they were sent.
let answers: ((result: CatalogResult) => void)[];
const answer = (index: number, result: CatalogResult) =>
  act(async () => answers[index](result));

beforeEach(() => {
  vi.clearAllMocks();
  answers = [];
  vi.mocked(saveProductPhotos).mockImplementation(
    () => new Promise((resolve) => answers.push(resolve)),
  );
  vi.mocked(discardPhotoFiles).mockResolvedValue();
  vi.mocked(uploadPhotos).mockImplementation(async (_c, files, _n, follow) => {
    follow?.onQueued([{ id: "x", file: files[0] }]);
    follow?.onDone("x", "1/x.jpg");
    return { result: OK, photos: [] };
  });
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
const addX = (panel: ReturnType<typeof open>) =>
  act(() => panel.now().add([new File(["x"], "x.png")]));

test("an order put back while its save is running is still a change to save", async () => {
  const panel = open("undo");
  act(() => panel.now().reorder(["b", "a"]));
  await panel.save();
  expect(panel.now().dirty).toBe(false);

  act(() => panel.now().reorder(["a", "b"]));
  expect(panel.now().dirty).toBe(true);

  await answer(0, OK);
  panel.serve("b", "a");
  expect(panel.ids()).toEqual(["a", "b"]);
  expect(panel.now().dirty).toBe(true);
});

test("a new photo deleted while its save is running is deleted by the next one", async () => {
  const panel = open("delete");
  await addX(panel);
  await panel.save();

  act(() => panel.now().remove("x"));
  expect(panel.now().dirty).toBe(true);
  expect(discardPhotoFiles).not.toHaveBeenCalled();
  await answer(0, OK);
  panel.serve("a", "b", "x");
  expect(panel.ids()).toEqual(["a", "b"]);

  await panel.save();
  expect(vi.mocked(saveProductPhotos).mock.calls[1]).toEqual([
    "delete",
    [{ id: "a" }, { id: "b" }],
    ["x"],
  ]);
});

test("once the list has what was saved, the panel follows the list again", async () => {
  const panel = open("follow");
  act(() => panel.now().remove("a"));
  await panel.save();
  await answer(0, OK);
  expect(panel.now().dirty).toBe(false);

  panel.serve("b");
  panel.serve("a", "b", "c");

  expect(panel.ids()).toEqual(["a", "b", "c"]);
  expect(panel.now().dirty).toBe(false);
});

test("leaving with changes keeps the files a running save carries", async () => {
  const panel = open("carried");
  await addX(panel);
  await panel.save();
  act(() => panel.now().remove("a"));

  panel.unmount();
  await new Promise((resolve) => setTimeout(resolve));

  expect(discardPhotoFiles).not.toHaveBeenCalled();
  await answer(0, FAILED);
  // It comes back whole when the product opens again.
  const again = open("carried");
  expect(again.ids()).toEqual(["a", "b", "x"]);
  expect(again.now().dirty).toBe(true);
});

test("a save that works clears the changes an earlier one left behind", async () => {
  const first = open("stale");
  act(() => first.now().remove("b"));
  await first.save();
  first.unmount();

  // Reopened, with other changes, before that save fails.
  const second = open("stale");
  act(() => second.now().reorder(["b", "a"]));
  await answer(0, FAILED);
  expect(second.ids()).toEqual(["b", "a"]);
  await second.save();
  await answer(1, OK);
  second.unmount();

  expect(open("stale", list("b", "a")).ids()).toEqual(["b", "a"]);
});

test("a clean panel that reopened the product takes back the changes of a failed save", async () => {
  const first = open("back");
  act(() => first.now().remove("b"));
  await first.save();
  first.unmount();
  const second = open("back");

  await answer(0, FAILED);

  expect(second.ids()).toEqual(["a"]);
  expect(second.now().dirty).toBe(true);
});
