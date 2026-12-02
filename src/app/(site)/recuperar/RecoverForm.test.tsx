import { act, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { RecoverForm } from "./RecoverForm";
import { recoverPassword } from "./recover";

vi.mock("./recover", () => ({ recoverPassword: vi.fn() }));

test("after sending, the screen gives the neutral message", async () => {
  vi.mocked(recoverPassword).mockResolvedValue({ status: "sent" });
  const { container } = render(<RecoverForm />);

  await act(async () => {
    container.querySelector("form")!.requestSubmit();
  });

  expect(screen.getByRole("heading", { name: "Revisá tu email" })).toBeTruthy();
  expect(
    screen.getByText(
      "Si el email está registrado, te enviamos un enlace para elegir una nueva contraseña.",
    ),
  ).toBeTruthy();
});
