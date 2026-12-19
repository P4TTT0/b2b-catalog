import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { AdminGate } from "./AdminGate";

const mocks = vi.hoisted(() => ({ viewer: { kind: "guest" } as Viewer }));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("./logInAdmin", () => ({ logInAdmin: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not-found");
  },
}));

beforeEach(() => {
  mocks.viewer = { kind: "guest" };
});

test("without a session it shows the admin login, with no sign-up", async () => {
  render(await AdminGate({ children: <p>Panel</p> }));

  screen.getByRole("heading", { name: "Panel de administración" });
  screen.getByLabelText("Email");
  screen.getByRole("button", { name: "Ingresar" });
  expect(screen.queryByText(/registr/i)).toBeNull();
  expect(screen.queryByText("Panel")).toBeNull();
});

test("an admin sees the page, not the login", async () => {
  mocks.viewer = { kind: "admin" };

  render(await AdminGate({ children: <p>Panel</p> }));

  screen.getByText("Panel");
  expect(
    screen.queryByRole("heading", { name: "Panel de administración" }),
  ).toBeNull();
  expect(screen.queryByLabelText("Email")).toBeNull();
});

test.each<Viewer>([
  { kind: "user", client: null },
  {
    kind: "user",
    client: { status: "approved", businessName: "x", minimumRequired: false },
  },
])("any other session gets a 404 (%o)", async (viewer) => {
  mocks.viewer = viewer;

  await expect(AdminGate({ children: <p>Panel</p> })).rejects.toThrow(
    "not-found",
  );
});
