import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { AdminMobileBar } from "./AdminMobileBar";

const mocks = vi.hoisted(() => ({ pathname: "/admin" }));
vi.mock("@/shell/actions", () => ({ logOut: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

beforeEach(() => {
  mocks.pathname = "/admin";
});

test("the menu button toggles the menu with Clientes, the site link and Salir", () => {
  render(<AdminMobileBar pending={2} />);

  const toggle = screen.getByRole("button", { name: "Abrir menú" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("link", { name: /Clientes/ })).toBeNull();

  fireEvent.click(toggle);

  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  const clients = screen.getByRole("link", { name: /Clientes/ });
  expect(clients.getAttribute("href")).toBe("/admin");
  expect(clients.textContent).toContain("2");
  expect(
    screen.getByRole("link", { name: "Volver al sitio" }).getAttribute("href"),
  ).toBe("/");
  screen.getByRole("button", { name: "Salir" });
});

test("the menu links to the settings and marks the section on view", () => {
  mocks.pathname = "/admin/configuracion";
  render(<AdminMobileBar pending={0} />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));

  const settings = screen.getByRole("link", { name: "Configuración" });
  expect(settings.getAttribute("href")).toBe("/admin/configuracion");
  expect(settings.getAttribute("aria-current")).toBe("page");
  expect(
    screen.getByRole("link", { name: "Clientes" }).getAttribute("aria-current"),
  ).toBeNull();
});

test("a link closes the menu", () => {
  render(<AdminMobileBar pending={0} />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));

  fireEvent.click(screen.getByRole("link", { name: "Volver al sitio" }));

  expect(
    screen
      .getByRole("button", { name: "Abrir menú" })
      .getAttribute("aria-expanded"),
  ).toBe("false");
  expect(screen.queryByRole("link", { name: "Volver al sitio" })).toBeNull();
});

test("Escape closes the menu", () => {
  render(<AdminMobileBar pending={0} />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));

  fireEvent.keyDown(document.body, { key: "Escape" });

  expect(screen.queryByRole("link", { name: "Clientes" })).toBeNull();
});
