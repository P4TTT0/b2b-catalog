import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { HelpTip } from "./HelpTip";

test("the hint opens on focus and describes the button, and Escape closes it", async () => {
  render(<HelpTip label="Qué es el CUIT">Está en tu constancia.</HelpTip>);
  const button = screen.getByRole("button", { name: "Qué es el CUIT" });

  fireEvent.focus(button);
  expect((await screen.findByRole("tooltip")).textContent).toBe(
    "Está en tu constancia.",
  );

  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("a tap opens the hint even when the browser does not focus the button", async () => {
  render(<HelpTip label="Qué es el CUIT">Está en tu constancia.</HelpTip>);

  fireEvent.click(screen.getByRole("button", { name: "Qué es el CUIT" }));

  expect((await screen.findByRole("tooltip")).textContent).toBe(
    "Está en tu constancia.",
  );
});
