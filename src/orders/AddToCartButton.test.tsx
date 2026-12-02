import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { AddToCartButton } from "./AddToCartButton";

const actions = vi.hoisted(() => ({ addToCart: vi.fn() }));
vi.mock("./actions", () => actions);

beforeEach(() => {
  vi.clearAllMocks();
  // Reduced motion: no envelope, so the test does not need the Web Animations API.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
});

test("the button stays enabled while an add is saving, and every tap adds", async () => {
  const first = Promise.withResolvers<{ ok: true }>();
  actions.addToCart.mockReturnValueOnce(first.promise);
  actions.addToCart.mockResolvedValue({ ok: true });
  render(
    <AddToCartButton code="A-100" lines={[{ variant: null, quantity: 20 }]}>
      Agregá al carrito
    </AddToCartButton>,
  );
  const add = screen.getByRole("button", { name: /Agregá al carrito/ });

  fireEvent.click(add);
  expect((add as HTMLButtonElement).disabled).toBe(false);
  expect(add.textContent).not.toContain("Agregando");
  fireEvent.click(add);

  await waitFor(() => expect(actions.addToCart).toHaveBeenCalledTimes(2));
  await act(async () => first.resolve({ ok: true }));
});
