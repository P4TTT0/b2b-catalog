import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
// At a limit a zoom button stays focusable: it is only marked as off.
const isOff = (name: string) =>
  button(name).getAttribute("aria-disabled") === "true";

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

  expect(isOff("Alejar")).toBe(true);
  fireEvent.click(button("Acercar"));
  expect(isOff("Acercar")).toBe(true);
  expect(isOff("Alejar")).toBe(false);
  fireEvent.click(button("Alejar"));
  expect(isOff("Alejar")).toBe(true);
  expect(isOff("Acercar")).toBe(false);
});

test("a zoom button at its limit keeps the focus, so the keys still reach the dialog", () => {
  renderViewer();

  button("Acercar").focus();
  fireEvent.click(button("Acercar"));

  expect(isOff("Acercar")).toBe(true);
  expect(button("Acercar").disabled).toBe(false);
  expect(document.activeElement).toBe(button("Acercar"));
});

test("a photo the screen already shows at its own pixels has no zoom buttons", async () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ width: 1920, height: 900 }),
  );
  renderViewer();
  const photo = screen.getByRole<HTMLImageElement>("img");
  Object.defineProperties(photo, {
    naturalWidth: { value: 1600 },
    naturalHeight: { value: 900 },
  });

  fireEvent.load(photo);

  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Acercar" })).toBeNull(),
  );
  expect(screen.queryByRole("button", { name: "Alejar" })).toBeNull();
  vi.restoreAllMocks();
});

test("the plus and minus keys zoom", () => {
  renderViewer();

  fireEvent.keyDown(dialog(), { key: "+" });
  expect(isOff("Acercar")).toBe(true);
  fireEvent.keyDown(dialog(), { key: "-" });
  expect(isOff("Alejar")).toBe(true);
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

  fireEvent.click(button("Acercar"));
  fireEvent.click(button("Foto siguiente"));

  expect(isOff("Alejar")).toBe(true);
});
