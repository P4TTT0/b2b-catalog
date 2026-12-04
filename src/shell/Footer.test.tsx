import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { SiteSettings } from "@/settings/siteSettings";

import { EmailLink, Footer, InstagramLink, WhatsAppLink } from "./Footer";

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

test("the footer has no links of its own: the catalog, the account and the cart live in the header", () => {
  render(<Footer />);

  expect(screen.queryAllByRole("link")).toEqual([]);
});

test("the footer links the email and the Instagram profile, which opens in a new tab", async () => {
  render(
    <>
      {await EmailLink()}
      {await InstagramLink()}
    </>,
  );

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

test("the footer opens a WhatsApp chat with the contact phone in a new tab", async () => {
  render(await WhatsAppLink());

  const whatsapp = screen.getByRole("link", {
    name: "WhatsApp de Distribuidora Lionel (se abre en otra pestaña)",
  });
  expect(whatsapp.getAttribute("href")).toBe("https://wa.me/5491155550000");
  expect(whatsapp.getAttribute("target")).toBe("_blank");
  expect(whatsapp.getAttribute("rel")).toContain("noopener");
});

test("without a contact phone the footer shows no WhatsApp link", async () => {
  mocks.settings.phone = "";

  const { container } = render(await WhatsAppLink());

  expect(container.innerHTML).toBe("");
});

test("without an Instagram username the footer shows no Instagram link", async () => {
  mocks.settings.instagram = null;

  const { container } = render(await InstagramLink());

  expect(container.innerHTML).toBe("");
});

test("when the settings cannot be read the footer has no contact instead of failing", async () => {
  mocks.failing = true;

  const { container } = render(
    <>
      {await EmailLink()}
      {await WhatsAppLink()}
      {await InstagramLink()}
    </>,
  );

  expect(container.innerHTML).toBe("");
});
