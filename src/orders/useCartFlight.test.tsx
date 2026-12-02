import { act, render } from "@testing-library/react";
import { Activity, useEffect } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { useCartFlight } from "./useCartFlight";

const hook: { current: ReturnType<typeof useCartFlight> } = {
  current: null as never,
};
function Harness() {
  const flight = useCartFlight();
  useEffect(() => {
    hook.current = flight;
  });
  return <>{flight.flight}</>;
}

const animate = vi.fn();
const cancelled: ((reason: Error) => void)[] = [];

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  animate.mockReset();
  animate.mockImplementation(() => ({ finished: Promise.resolve() }));
  Element.prototype.animate = animate;
  cancelled.length = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const envelopeShows = () => document.body.querySelector(".fixed") !== null;

test("an add that lands before the envelope mounted does not leave it stuck", async () => {
  render(<Harness />);

  await act(async () => {
    hook.current.start(document.body);
    await hook.current.land(true);
  });

  expect(envelopeShows()).toBe(false);
});

test("leaving the page mid-flight is not an unhandled rejection", async () => {
  const cart = document.createElement("a");
  cart.dataset.cartTarget = "";
  cart.getBoundingClientRect = () => new DOMRect(900, 10, 40, 40);
  document.body.append(cart);
  const { unmount } = render(<Harness />);
  await act(async () => hook.current.start(document.body));
  animate.mockImplementation(() => ({
    finished: new Promise((_, reject) => cancelled.push(reject)),
  }));

  const landing = hook.current.land(true);
  unmount();
  cancelled.forEach((reject) =>
    reject(new DOMException("cancelled", "AbortError")),
  );

  await expect(landing).resolves.toBeUndefined();
});

test("a cart without a box makes the envelope fade instead of flying to the corner", async () => {
  const cart = document.createElement("a");
  cart.dataset.cartTarget = "";
  document.body.append(cart);
  render(<Harness />);
  await act(async () => hook.current.start(document.body));

  await act(async () => hook.current.land(true));

  expect(animate.mock.contexts).not.toContain(cart);
  expect(envelopeShows()).toBe(false);
});

test("an envelope in flight when the page is left does not come back with it", async () => {
  const cart = document.createElement("a");
  cart.dataset.cartTarget = "";
  cart.getBoundingClientRect = () => new DOMRect(900, 10, 40, 40);
  document.body.append(cart);
  const page = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <Harness />
    </Activity>
  );
  const { rerender } = render(page("visible"));
  await act(async () => hook.current.start(document.body));
  animate.mockImplementation(() => ({ finished: new Promise(() => {}) }));
  void hook.current.land(true);

  await act(async () => rerender(page("hidden")));
  await act(async () => rerender(page("visible")));

  expect(envelopeShows()).toBe(false);
});
