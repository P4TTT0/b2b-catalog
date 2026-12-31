import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { PhotoThumbs, shownThumbs } from "./PhotoThumbs";

test.each([
  ["all of them when they fit", 9, 720, 9],
  ["five when they do not", 13, 720, 5],
  ["three on a narrow phone", 13, 280, 3],
  ["all of them before the frame is measured", 13, 0, 13],
])("the strip shows %s", (_name, count, width, shown) => {
  expect(shownThumbs(count, width)).toBe(shown);
});

const scrollTo = vi.fn();

// jsdom has no layout: a 720 px frame, reported as soon as it is observed.
beforeEach(() => {
  scrollTo.mockReset();
  Element.prototype.scrollTo = scrollTo;
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(720);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private report: () => void) {}
      observe() {
        this.report();
      }
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Strip({ count }: { count: number }) {
  const [current, setCurrent] = useState(0);
  return (
    <div>
      <PhotoThumbs
        urls={Array.from({ length: count }, (_, index) => `${index}.jpg`)}
        current={current}
        onSelect={setCurrent}
        renderPhoto={() => null}
      />
    </div>
  );
}

const selected = () =>
  screen
    .getAllByRole("button")
    .findIndex((button) => button.getAttribute("aria-current") === "true");

test("choosing a photo of a long strip brings it to the middle, without selecting the ones it passes", () => {
  render(<Strip count={13} />);

  fireEvent.click(screen.getByRole("button", { name: "Ver foto 5" }));
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 240, behavior: "smooth" });

  fireEvent.scroll(screen.getByRole("list"), { target: { scrollLeft: 120 } });
  expect(selected()).toBe(4);
});

test("dragging a long strip selects the photo in the middle and does not fight the finger", () => {
  render(<Strip count={13} />);
  scrollTo.mockReset();
  const list = screen.getByRole("list");

  fireEvent.touchMove(list);
  fireEvent.scroll(list, { target: { scrollLeft: 185 } });

  expect(selected()).toBe(3);
  expect(scrollTo).not.toHaveBeenCalled();
});

test("the wheel goes one photo at a time and leaves the page its scroll at the ends", () => {
  render(<Strip count={13} />);
  const list = screen.getByRole("list");

  // fireEvent returns false when the event was stopped.
  expect(fireEvent.wheel(list, { deltaY: -100 })).toBe(true);
  expect(fireEvent.wheel(list, { deltaY: 100 })).toBe(false);
  expect(selected()).toBe(1);
});

test("a strip that fits does not move", () => {
  render(<Strip count={9} />);

  fireEvent.click(screen.getByRole("button", { name: "Ver foto 5" }));

  expect(selected()).toBe(4);
  expect(scrollTo).not.toHaveBeenCalled();
});

test("zooming and a page scroll that passes over the strip leave the photo alone", () => {
  render(<Strip count={13} />);
  const list = screen.getByRole("list");

  expect(fireEvent.wheel(list, { deltaY: 100, ctrlKey: true })).toBe(true);
  fireEvent.wheel(list, { deltaY: 100, cancelable: false });

  expect(selected()).toBe(0);
});

test("a photo selected by hand is centered again when the strip is redrawn", () => {
  let report = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(run: () => void) {
        report = run;
      }
      observe() {
        report();
      }
      disconnect() {}
    },
  );
  const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get");
  const resize = (px: number) =>
    act(() => {
      width.mockReturnValue(px);
      report();
    });
  width.mockReturnValue(343);
  render(<Strip count={8} />);
  const list = screen.getByRole("list");
  fireEvent.touchMove(list);
  fireEvent.scroll(list, { target: { scrollLeft: 240 } });
  expect(selected()).toBe(4);

  resize(720);
  scrollTo.mockReset();
  resize(343);

  expect(scrollTo).toHaveBeenCalledWith({ left: 240, behavior: "smooth" });
});

test("a long strip is a single tab stop", () => {
  render(<Strip count={13} />);

  const stops = screen.getAllByRole("button").filter((b) => b.tabIndex === 0);
  expect(stops).toEqual([screen.getByRole("button", { name: "Ver foto 1" })]);
});
