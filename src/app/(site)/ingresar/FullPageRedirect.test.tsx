import { render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { FullPageRedirect } from "./FullPageRedirect";

afterEach(() => {
  vi.unstubAllGlobals();
});

// Regression: a client navigation kept the guest header of a tab where the user had signed in elsewhere.
test("it leaves with a full page load that replaces the page in the history", () => {
  const replace = vi.fn();
  vi.stubGlobal("location", { ...window.location, replace });

  render(<FullPageRedirect to="/carrito" />);

  expect(replace).toHaveBeenCalledExactlyOnceWith("/carrito");
});
