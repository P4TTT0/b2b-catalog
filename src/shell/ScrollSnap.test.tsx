import { render } from "@testing-library/react";
import { expect, test } from "vitest";

import { ScrollSnap } from "./ScrollSnap";

test("snapping is on only while the page that asks for it is shown", () => {
  const { unmount } = render(<ScrollSnap />);
  expect(document.documentElement.hasAttribute("data-scroll-snap")).toBe(true);

  unmount();
  expect(document.documentElement.hasAttribute("data-scroll-snap")).toBe(false);
});
