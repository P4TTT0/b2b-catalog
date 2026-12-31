import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import { deleteProductImage, reorderProductImages } from "./photoActions";
import { MAX_PHOTOS } from "./photoCount";
import { PhotoStrip } from "./PhotoStrip";
import { uploadPhotos } from "./photoUpload";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./photoActions", () => ({
  deleteProductImage: vi.fn(),
  reorderProductImages: vi.fn(),
}));
vi.mock("./photoUpload", () => ({ uploadPhotos: vi.fn() }));

const images = ["a", "b", "c"].map((id) => ({
  id,
  url: `http://127.0.0.1/${id}.jpg`,
}));

const renderStrip = (list = images) =>
  render(
    <ActionHintProvider>
      <PhotoStrip code="41210" images={list} />
    </ActionHintProvider>,
  );

// jsdom does not implement modal dialogs: the stubs set and remove the open attribute and fire the close event.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

beforeEach(() => {
  vi.mocked(deleteProductImage).mockReset();
  vi.mocked(reorderProductImages).mockReset();
  vi.mocked(uploadPhotos).mockReset();
  vi.mocked(reorderProductImages).mockResolvedValue({ ok: true, message: "" });
  vi.mocked(deleteProductImage).mockResolvedValue({ ok: true, message: "" });
});

test("the first photo is the main one and one slot offers to add", () => {
  renderStrip();

  screen.getByText("Principal");
  expect(screen.getAllByRole("img")).toHaveLength(3);
  expect(screen.getAllByRole("listitem")).toHaveLength(4);
  screen.getByRole("button", { name: "Agregar fotos" });
});

const photo = (position: number) =>
  screen.getByRole("listitem", { name: `Foto ${position} de 3` });

test("there are no arrow buttons: the photos move with the keyboard", async () => {
  renderStrip();

  expect(screen.queryByRole("button", { name: /Mover la foto/ })).toBeNull();

  await act(async () => fireEvent.keyDown(photo(2), { key: "ArrowLeft" }));

  expect(reorderProductImages).toHaveBeenCalledWith("41210", ["b", "a", "c"]);
  expect(screen.getByRole("status").textContent).toBe("Movido a la posición 1");
});

test("the right arrow moves a photo later and the strip explains the keys", async () => {
  renderStrip();

  expect(photo(1).getAttribute("aria-describedby")).toBeTruthy();
  await act(async () => fireEvent.keyDown(photo(1), { key: "ArrowRight" }));

  expect(reorderProductImages).toHaveBeenCalledWith("41210", ["b", "a", "c"]);
});

test("the first photo cannot move left and the last cannot move right", async () => {
  renderStrip();

  await act(async () => {
    fireEvent.keyDown(photo(1), { key: "ArrowLeft" });
    fireEvent.keyDown(photo(3), { key: "ArrowRight" });
  });

  expect(reorderProductImages).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toBe("");
});

test("deleting is one click and the photo goes at once", async () => {
  let finish: () => void = () => {};
  vi.mocked(deleteProductImage).mockReturnValue(
    new Promise((resolve) => {
      finish = () => resolve({ ok: true, message: "" });
    }),
  );
  renderStrip();

  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Borrar la foto 2" })),
  );

  expect(deleteProductImage).toHaveBeenCalledWith("b");
  expect(screen.queryByRole("listitem", { name: "Foto 3 de 3" })).toBeNull();
  await act(async () => finish());
});

test("picked files are uploaded with the current photo count", async () => {
  vi.mocked(uploadPhotos).mockResolvedValue({
    ok: true,
    message: "Subimos 1 foto.",
  });
  const { container } = renderStrip();
  const file = new File(["x"], "a.png", { type: "image/png" });

  await act(async () =>
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [file] },
    }),
  );

  expect(uploadPhotos).toHaveBeenCalledWith(
    "41210",
    [file],
    3,
    expect.any(Function),
  );
  screen.getByRole("group");
});

test("a photo being uploaded shows as pending and nothing else waits for it", async () => {
  let finish: () => void = () => {};
  vi.mocked(uploadPhotos).mockImplementation(
    (_code, files, _count, onFileDone) =>
      new Promise((resolve) => {
        finish = () => {
          onFileDone?.(files[0], true);
          resolve({ ok: true, message: "" });
        };
      }),
  );
  URL.createObjectURL = vi.fn(() => "blob:photo");
  URL.revokeObjectURL = vi.fn();
  const { container, rerender } = renderStrip();
  const file = new File(["x"], "nueva.png", { type: "image/png" });

  await act(async () =>
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [file] },
    }),
  );

  screen.getByRole("img", { name: "Subiendo nueva.png" });
  // Reordering and deleting stay available meanwhile.
  await act(async () => fireEvent.keyDown(photo(2), { key: "ArrowLeft" }));
  expect(reorderProductImages).toHaveBeenCalledWith("41210", ["b", "a", "c"]);
  expect(
    screen
      .getByRole("button", { name: "Borrar la foto 1" })
      .hasAttribute("disabled"),
  ).toBe(false);

  // The server has the photo, but the list does not show it yet: the thumbnail stays, with no empty slot in between.
  await act(async () => finish());
  screen.getByRole("img", { name: "Subiendo nueva.png" });
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();

  rerender(
    <ActionHintProvider>
      <PhotoStrip
        code="41210"
        images={[...images, { id: "d", url: "http://127.0.0.1/d.jpg" }]}
      />
    </ActionHintProvider>,
  );
  expect(screen.queryByRole("img", { name: /Subiendo/ })).toBeNull();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:photo");
});

test("leaving while a photo uploads frees its preview", async () => {
  vi.mocked(uploadPhotos).mockReturnValue(new Promise(() => {}));
  URL.createObjectURL = vi.fn(() => "blob:gone");
  URL.revokeObjectURL = vi.fn();
  const { container, unmount } = renderStrip();

  await act(async () =>
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
    }),
  );
  unmount();

  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:gone");
});

test("at the photo limit there is no slot to add more", () => {
  renderStrip(
    Array.from({ length: MAX_PHOTOS }, (_, index) => ({
      id: `p${index}`,
      url: `http://127.0.0.1/${index}.jpg`,
    })),
  );

  expect(screen.queryByRole("button", { name: "Agregar fotos" })).toBeNull();
});

test("a photo dragged with the pointer onto another one takes its place", async () => {
  renderStrip();
  const target = photo(3);
  document.elementFromPoint = vi.fn(() => target);

  await act(async () => {
    fireEvent.pointerDown(photo(1), { clientX: 0, clientY: 0, button: 0 });
    fireEvent.pointerMove(photo(1), { clientX: 60, clientY: 0 });
  });
  await act(async () => {
    fireEvent.pointerUp(photo(1), { clientX: 60, clientY: 0 });
  });

  expect(reorderProductImages).toHaveBeenCalledWith("41210", ["b", "c", "a"]);
  // @ts-expect-error jsdom does not implement it.
  delete document.elementFromPoint;
});

test("the dragged photo follows the pointer and marks the side where it lands", async () => {
  renderStrip();
  // The lifted photo is under the pointer, on top of the one it is dragged over.
  document.elementsFromPoint = vi.fn(() => [photo(1), photo(3)]);

  expect(photo(1).style.cursor).toBe("grab");
  await act(async () => {
    fireEvent.pointerDown(photo(1), { clientX: 0, clientY: 0, button: 0 });
    fireEvent.pointerMove(photo(1), { clientX: 60, clientY: 4 });
  });

  expect(photo(1).style.cursor).toBe("grabbing");
  expect(photo(1).style.transform).toContain("translate(60px, 4px)");
  expect(
    photo(3).querySelector("[data-drop-side]")?.getAttribute("data-drop-side"),
  ).toBe("after");

  await act(async () => {
    fireEvent.pointerUp(photo(1), { clientX: 60, clientY: 4 });
  });
  expect(reorderProductImages).toHaveBeenCalledWith("41210", ["b", "c", "a"]);
  expect(photo(1).style.transform).toBe("");
  // @ts-expect-error jsdom does not implement it.
  delete document.elementsFromPoint;
});

test("a press on the delete button does not start a drag", async () => {
  renderStrip();
  document.elementFromPoint = vi.fn(() => photo(3));

  await act(async () => {
    const trash = screen.getByRole("button", { name: "Borrar la foto 1" });
    fireEvent.pointerDown(trash, { clientX: 0, clientY: 0, button: 0 });
    fireEvent.pointerMove(trash, { clientX: 60, clientY: 0 });
    fireEvent.pointerUp(trash, { clientX: 60, clientY: 0 });
  });

  expect(reorderProductImages).not.toHaveBeenCalled();
  // @ts-expect-error jsdom does not implement it.
  delete document.elementFromPoint;
});

test("the thumbnail also goes when the new photo reaches the list before the upload reports done", async () => {
  let finish: () => void = () => {};
  vi.mocked(uploadPhotos).mockImplementation(
    (_code, files, _count, onFileDone) =>
      new Promise((resolve) => {
        finish = () => {
          onFileDone?.(files[0], true);
          resolve({ ok: true, message: "" });
        };
      }),
  );
  URL.createObjectURL = vi.fn(() => "blob:early");
  URL.revokeObjectURL = vi.fn();
  const { container, rerender } = renderStrip();

  await act(async () =>
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
    }),
  );
  rerender(
    <ActionHintProvider>
      <PhotoStrip
        code="41210"
        images={[...images, { id: "d", url: "http://127.0.0.1/d.jpg" }]}
      />
    </ActionHintProvider>,
  );
  screen.getByRole("img", { name: "Subiendo a.png" });
  await act(async () => finish());

  expect(screen.queryByRole("img", { name: /Subiendo/ })).toBeNull();
  expect(screen.getAllByRole("button", { name: "Agregar fotos" })).toHaveLength(
    1,
  );
});

test("a click on a photo opens it large, and the arrows and thumbnails go through the others", () => {
  renderStrip();

  fireEvent.click(screen.getByRole("img", { name: "Foto 2" }));

  const viewer = screen.getByRole("dialog", { name: "Foto 2 de 3" });
  fireEvent.click(screen.getByRole("button", { name: "Foto siguiente" }));
  expect(viewer.getAttribute("aria-label")).toBe("Foto 3 de 3");
  // The arrows wrap around, like the public gallery's.
  fireEvent.click(screen.getByRole("button", { name: "Foto siguiente" }));
  expect(viewer.getAttribute("aria-label")).toBe("Foto 1 de 3");
  fireEvent.keyDown(viewer, { key: "ArrowLeft" });
  expect(viewer.getAttribute("aria-label")).toBe("Foto 3 de 3");
  fireEvent.click(screen.getByRole("button", { name: "Ver foto 2" }));
  expect(viewer.getAttribute("aria-label")).toBe("Foto 2 de 3");

  fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a single photo opens without any way to go to another", () => {
  renderStrip([images[0]]);

  fireEvent.click(screen.getByRole("img", { name: "Foto 1" }));

  screen.getByRole("dialog", { name: "Foto 1 de 1" });
  expect(screen.queryByRole("button", { name: "Foto siguiente" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Ver foto/ })).toBeNull();
  screen.getByRole("button", { name: "Cerrar" });
});

test("Enter on a focused photo opens it, and a drag does not", () => {
  renderStrip();

  fireEvent.pointerDown(photo(1), { clientX: 0, clientY: 0 });
  fireEvent.click(photo(1), { clientX: 40, clientY: 0 });
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.keyDown(photo(1), { key: "Enter" });
  screen.getByRole("dialog", { name: "Foto 1 de 3" });
});

test("closing the large photo does not reach the drawer around it", () => {
  const drawerClosed = vi.fn();
  render(
    <ActionHintProvider>
      <dialog open onClose={drawerClosed}>
        <PhotoStrip code="41210" images={images} />
      </dialog>
    </ActionHintProvider>,
  );

  fireEvent.click(screen.getByRole("img", { name: "Foto 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

  expect(screen.queryByRole("dialog", { name: /de 3/ })).toBeNull();
  expect(drawerClosed).not.toHaveBeenCalled();
});
