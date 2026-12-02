import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { AdminFrame } from "./AdminFrame";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  pending: 0,
  pathname: "/admin",
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("./adminClients", () => ({
  getPendingCount: async () => mocks.pending,
}));
vi.mock("@/shell/actions", () => ({ logOut: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

beforeEach(() => {
  mocks.viewer = { kind: "admin" };
  mocks.pending = 0;
  mocks.pathname = "/admin";
});

test("an admin gets the rail with the pending count, the site link and Salir", async () => {
  mocks.pending = 3;
  render(await AdminFrame({ children: <p>Contenido</p> }));

  screen.getByText("Contenido");
  screen.getByRole("navigation", { name: "Secciones del panel" });
  const clients = screen.getByRole("link", { name: /Clientes/ });
  expect(clients.getAttribute("href")).toBe("/admin");
  expect(clients.getAttribute("aria-current")).toBe("page");
  expect(clients.textContent).toContain("3");
  expect(
    screen.getByRole("link", { name: "Volver al sitio" }).getAttribute("href"),
  ).toBe("/");
  screen.getByRole("button", { name: "Salir" });
});

test("the rail links to the settings and marks the section on view", async () => {
  mocks.pathname = "/admin/configuracion";
  render(await AdminFrame({ children: <p>Contenido</p> }));

  const settings = screen.getByRole("link", { name: "Configuración" });
  expect(settings.getAttribute("href")).toBe("/admin/configuracion");
  expect(settings.getAttribute("aria-current")).toBe("page");
  expect(
    screen.getByRole("link", { name: "Clientes" }).getAttribute("aria-current"),
  ).toBeNull();
});

test("without pending clients there is no badge", async () => {
  render(await AdminFrame({ children: <p>Contenido</p> }));

  screen.getByRole("link", { name: "Clientes" });
  expect(screen.queryByText(/pendientes/)).toBeNull();
});

test.each<Viewer>([{ kind: "guest" }, { kind: "user", client: null }])(
  "%o gets the page alone, without the rail",
  async (viewer) => {
    mocks.viewer = viewer;
    render(await AdminFrame({ children: <p>Ingreso</p> }));

    screen.getByText("Ingreso");
    expect(screen.queryByRole("navigation")).toBeNull();
  },
);

test("the rail links to the catalog and marks it for its pages", async () => {
  mocks.pathname = "/admin/catalogo";
  render(await AdminFrame({ children: <p>Contenido</p> }));

  const catalog = screen.getByRole("link", { name: "Catálogo" });
  expect(catalog.getAttribute("href")).toBe("/admin/catalogo");
  expect(catalog.getAttribute("aria-current")).toBe("page");
  expect(
    screen.getByRole("link", { name: "Clientes" }).getAttribute("aria-current"),
  ).toBeNull();
});
