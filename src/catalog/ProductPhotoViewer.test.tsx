import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, expect, test, vi } from "vitest";

import { ProductPhotoViewer } from "./ProductPhotoViewer";

const urls = [
  "https://img.test/a.jpg",
  "https://img.test/b.jpg",
  "https://img.test/c.jpg",
];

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

const renderViewer = (list = urls, onClose = vi.fn()) => {
  render(
    <ProductPhotoViewer
      urls={list}
      name="Carpeta"
      start={0}
      onClose={onClose}
    />,
  );
  return onClose;
};

const dialog = () => screen.getByRole("dialog", { name: "Carpeta" });

test("it opens as a modal dialog on the starting photo", () => {
  renderViewer();

  screen.getByText("1/3");
  expect(dialog().hasAttribute("open")).toBe(true);
});

test("the close button closes it and reports the photo that was showing", () => {
  const onClose = renderViewer();

  fireEvent.click(screen.getByRole("button", { name: "Foto siguiente" }));
  fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

  expect(onClose).toHaveBeenCalledWith(1);
});

test("the arrows and the arrow keys go through the photos and wrap around", () => {
  renderViewer();

  fireEvent.click(screen.getByRole("button", { name: "Foto anterior" }));
  screen.getByText("3/3");
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  screen.getByText("1/3");
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  screen.getByText("2/3");
  fireEvent.keyDown(dialog(), { key: "ArrowLeft" });
  screen.getByText("1/3");
});

test("a single photo has no counter or arrows", () => {
  renderViewer([urls[0]]);

  expect(screen.queryByText(/\d\/\d/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Foto siguiente" })).toBeNull();
});

test("zoom in stops at 2x and zoom out at 1x", () => {
  renderViewer();
  const zoomIn = screen.getByRole<HTMLButtonElement>("button", {
    name: "Acercar",
  });
  const zoomOut = screen.getByRole<HTMLButtonElement>("button", {
    name: "Alejar",
  });

  expect(zoomOut.disabled).toBe(true);
  fireEvent.click(zoomIn);
  expect(zoomIn.disabled).toBe(true);
  expect(zoomOut.disabled).toBe(false);
  fireEvent.click(zoomOut);
  expect(zoomOut.disabled).toBe(true);
  expect(zoomIn.disabled).toBe(false);
});

test("the plus and minus keys zoom", () => {
  renderViewer();

  fireEvent.keyDown(dialog(), { key: "+" });
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Acercar" }).disabled,
  ).toBe(true);
  fireEvent.keyDown(dialog(), { key: "-" });
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Alejar" }).disabled,
  ).toBe(true);
});

test("zoomed, the arrow keys move the photo instead of changing it", () => {
  renderViewer();

  fireEvent.click(screen.getByRole("button", { name: "Acercar" }));
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  screen.getByText("1/3");

  fireEvent.click(screen.getByRole("button", { name: "Alejar" }));
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  screen.getByText("2/3");
});

test("changing photo resets the zoom", () => {
  renderViewer();

  fireEvent.click(screen.getByRole("button", { name: "Acercar" }));
  fireEvent.click(screen.getByRole("button", { name: "Foto siguiente" }));

  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Alejar" }).disabled,
  ).toBe(true);
});
