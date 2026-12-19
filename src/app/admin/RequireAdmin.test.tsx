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

// Stands for the page's data: it runs only if it is rendered.
const pageData = vi.fn(() => <p>Panel</p>);
const PageData = () => pageData();

beforeEach(() => {
  mocks.viewer = { kind: "guest" };
  pageData.mockClear();
});

test("a guest goes to the admin login and never runs the page's queries", async () => {
  await expect(RequireAdmin({ children: <PageData /> })).rejects.toThrow(
    "redirect:/admin",
  );
  expect(pageData).not.toHaveBeenCalled();
});

test.each<Viewer>([
  { kind: "user", client: null },
  { kind: "user", client: { status: "approved", businessName: "x" } },
])(
  "any other session gets a 404 and never runs the page's queries (%o)",
  async (viewer) => {
    mocks.viewer = viewer;

    await expect(RequireAdmin({ children: <PageData /> })).rejects.toThrow(
      "not-found",
    );
    expect(pageData).not.toHaveBeenCalled();
  },
);

test("an admin gets the page", async () => {
  mocks.viewer = { kind: "admin" };

  render(await RequireAdmin({ children: <PageData /> }));

  screen.getByText("Panel");
});
