import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import { MAX_PHOTOS } from "./photoCount";
import { PhotoStrip } from "./PhotoStrip";
import type { DraftPhoto } from "./usePhotoDraft";

const images = ["a", "b", "c"].map((id) => ({
  id,
  url: `http://127.0.0.1/${id}.jpg`,
}));

const onAdd = vi.fn();
const onRemove = vi.fn();
const onReorder = vi.fn();

const renderStrip = (photos: DraftPhoto[] = images) =>
  render(
    <ActionHintProvider>
      <PhotoStrip
        photos={photos}
        onAdd={onAdd}
        onRemove={onRemove}
        onReorder={onReorder}
      />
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

beforeEach(() => vi.clearAllMocks());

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

  expect(onReorder).toHaveBeenCalledWith(["b", "a", "c"]);
  expect(screen.getByRole("status").textContent).toBe("Movido a la posición 1");
});

test("the right arrow moves a photo later and the strip explains the keys", async () => {
  renderStrip();

  expect(photo(1).getAttribute("aria-describedby")).toBeTruthy();
  await act(async () => fireEvent.keyDown(photo(1), { key: "ArrowRight" }));

  expect(onReorder).toHaveBeenCalledWith(["b", "a", "c"]);
});

test("the first photo cannot move left and the last cannot move right", async () => {
  renderStrip();

  await act(async () => {
    fireEvent.keyDown(photo(1), { key: "ArrowLeft" });
    fireEvent.keyDown(photo(3), { key: "ArrowRight" });
  });

  expect(onReorder).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toBe("");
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

  expect(onReorder).toHaveBeenCalledWith(["b", "c", "a"]);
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
  expect(onReorder).toHaveBeenCalledWith(["b", "c", "a"]);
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

  expect(onReorder).not.toHaveBeenCalled();
  // @ts-expect-error jsdom does not implement it.
  delete document.elementFromPoint;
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
        <PhotoStrip
          photos={images}
          onAdd={onAdd}
          onRemove={onRemove}
          onReorder={onReorder}
        />
      </dialog>
    </ActionHintProvider>,
  );

  fireEvent.click(screen.getByRole("img", { name: "Foto 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

  expect(screen.queryByRole("dialog", { name: /de 3/ })).toBeNull();
  expect(drawerClosed).not.toHaveBeenCalled();
});

test("picked files and the delete button are handed to the panel", () => {
  const { container } = renderStrip();
  const file = new File(["x"], "a.png", { type: "image/png" });

  fireEvent.change(container.querySelector('input[type="file"]')!, {
    target: { files: [file] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Borrar la foto 2" }));

  expect(onAdd).toHaveBeenCalledWith([file]);
  expect(onRemove).toHaveBeenCalledWith("b");
});

test("each new photo shows its own progress, and the bar how many are up", () => {
  renderStrip([
    images[0],
    ...(["ready", "uploading", "waiting"] as const).map((status) => ({
      id: status,
      url: `blob:${status}`,
      upload: { name: status, status },
    })),
  ]);

  screen.getByText("Subiendo fotos: 1 de 3");
  screen.getByText("Lista para guardar");
  screen.getByText("Subiendo");
  screen.getByText("En espera");
  // Only what is up can be deleted.
  expect(screen.getAllByRole("button", { name: /^Borrar/ })).toHaveLength(2);
});
