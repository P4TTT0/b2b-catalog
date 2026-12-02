import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { TextField } from "./TextField";

test("an error marks the input invalid and describes it", () => {
  render(<TextField label="Email" error="Ingresá un email válido." />);

  const input = screen.getByLabelText("Email");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("aria-describedby")).toBe(
    screen.getByText("Ingresá un email válido.").id,
  );
});
