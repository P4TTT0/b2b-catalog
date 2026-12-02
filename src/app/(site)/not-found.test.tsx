import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import NotFound from "./not-found";

// Regression: the store's 404 renders inside the (site) layout, so it must not bring the header and
// footer again.
test("the store's 404 shows the message without its own header or footer", () => {
  render(<NotFound />);

  screen.getByRole("heading", { name: "No encontramos esta página." });
  expect(screen.getByRole("link", { name: "Volvé al inicio" })).toBeTruthy();
  expect(screen.queryByRole("banner")).toBeNull();
  expect(screen.queryByRole("contentinfo")).toBeNull();
});
