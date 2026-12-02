import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { isBlankPaper, pointOpacity } from "./PencilDoodle";

test("a stroke starts on the blank background", () => {
  render(<div data-testid="paper" />);

  expect(isBlankPaper(screen.getByTestId("paper"))).toBe(true);
});

test("a stroke never starts on text, so it can still be selected", () => {
  render(<p>Más de 25 años acompañando a librerías.</p>);

  expect(isBlankPaper(screen.getByText(/Más de 25 años/))).toBe(false);
});

test("a stroke never starts on a link or a button", () => {
  render(
    <>
      <a href="https://example.com">
        <span data-testid="in-link" />
      </a>
      <button type="button">Agregá al carrito</button>
    </>,
  );

  expect(isBlankPaper(screen.getByTestId("in-link"))).toBe(false);
  expect(isBlankPaper(screen.getByRole("button"))).toBe(false);
});

test("a stroke never starts in the header, which sits above the drawing", () => {
  render(
    <header>
      <div data-testid="in-header" />
    </header>,
  );

  expect(isBlankPaper(screen.getByTestId("in-header"))).toBe(false);
});

test("a point stays fully visible while it is held", () => {
  expect(pointOpacity(0, false)).toBe(1);
  expect(pointOpacity(1400, false)).toBe(1);
});

test("a point fades out after the hold, and is gone once the fade ends", () => {
  const fading = pointOpacity(2000, false);

  expect(fading).toBeGreaterThan(0);
  expect(fading).toBeLessThan(1);
  expect(pointOpacity(2500, false)).toBe(0);
  expect(pointOpacity(10_000, false)).toBe(0);
});

test("with reduced motion a point disappears at once after the hold", () => {
  expect(pointOpacity(1400, true)).toBe(1);
  expect(pointOpacity(1600, true)).toBe(0);
});
