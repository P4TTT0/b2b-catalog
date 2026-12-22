import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { RequireAdmin } from "./RequireAdmin";

const mocks = vi.hoisted(() => ({ viewer: { kind: "guest" } as Viewer }));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  notFound: () => {
    throw new Error("not-found");
  },
}));

beforeEach(() => {
  mocks.viewer = { kind: "guest" };
});

test("a guest goes to the admin login", async () => {
  await expect(RequireAdmin({ children: <p>Panel</p> })).rejects.toThrow(
    "redirect:/admin",
  );
});

test.each<Viewer>([
  { kind: "user", client: null },
  {
    kind: "user",
    client: { status: "approved", businessName: "x", minimumRequired: true },
  },
])("any other session gets a 404 (%o)", async (viewer) => {
  mocks.viewer = viewer;

  await expect(RequireAdmin({ children: <p>Panel</p> })).rejects.toThrow(
    "not-found",
  );
});

// The regression: the page's data used to render beside the check instead of inside it.
test("an admin gets the page it wraps", async () => {
  mocks.viewer = { kind: "admin" };

  render(await RequireAdmin({ children: <p>Panel</p> }));

  screen.getByText("Panel");
});
