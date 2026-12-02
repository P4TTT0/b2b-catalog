import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { SiteSettings } from "@/settings/siteSettings";

import type { Viewer } from "@/auth/viewer";

import { AccountLinks, FooterContact } from "./Footer";

vi.mock("next/navigation", () => ({
  usePathname: () => "/categorias",
  useSearchParams: () => new URLSearchParams(),
}));

const mocks = vi.hoisted(() => ({
  settings: {} as SiteSettings,
  failing: false,
}));
vi.mock("@/settings/siteSettings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/settings/siteSettings")>()),
  findSiteSettings: async () => (mocks.failing ? null : mocks.settings),
}));

beforeEach(() => {
  mocks.failing = false;
  mocks.settings = {
    email: "ventas@lionel.example",
    phone: "11 5555 0000",
    minOrderNet: 130000,
    instagram: "lionel.distribuidora",
  };
});

test("the footer links the email and the Instagram profile, which opens in a new tab", async () => {
  render(await FooterContact());

  expect(
    screen
      .getByRole("link", { name: "ventas@lionel.example" })
      .getAttribute("href"),
  ).toBe("mailto:ventas@lionel.example");
  const instagram = screen.getByRole("link", {
    name: "Instagram de Distribuidora Lionel (se abre en otra pestaña)",
  });
  expect(instagram.getAttribute("href")).toBe(
    "https://www.instagram.com/lionel.distribuidora/",
  );
  expect(instagram.getAttribute("target")).toBe("_blank");
  expect(instagram.getAttribute("rel")).toContain("noopener");
});

test("without an Instagram username the footer shows no Instagram link", async () => {
  mocks.settings.instagram = null;

  render(await FooterContact());

  screen.getByRole("link", { name: "ventas@lionel.example" });
  expect(screen.queryByRole("link", { name: /Instagram/ })).toBeNull();
});

test("when the settings cannot be read the footer has no contact instead of failing", async () => {
  mocks.failing = true;

  const { container } = render(await FooterContact());

  expect(container.innerHTML).toBe("");
});

const accountLinks = async (viewer: Viewer) => {
  render(await AccountLinks({ viewer: Promise.resolve(viewer) }));
  return screen.getAllByRole("link").map((link) => link.textContent);
};

test("a guest's account column offers logging in or signing up", async () => {
  expect(await accountLinks({ kind: "guest" })).toEqual([
    "Ingresá o registrate",
    "Tu pedido",
  ]);
});

test("a signed-in client's account column offers no login or sign-up", async () => {
  expect(
    await accountLinks({
      kind: "user",
      client: { status: "approved", businessName: "Librería San Martín" },
    }),
  ).toEqual(["Mis pedidos", "Tu pedido"]);
});

test("the admin's account column leads to the panel", async () => {
  expect(await accountLinks({ kind: "admin" })).toEqual(["Panel", "Tu pedido"]);
});
