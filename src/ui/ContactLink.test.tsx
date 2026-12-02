import { render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { ContactLink } from "./ContactLink";

const mocks = vi.hoisted(() => ({ findSiteSettings: vi.fn() }));
vi.mock("@/settings/siteSettings", () => mocks);

afterEach(() => vi.restoreAllMocks());

test("it links the email of the site settings", async () => {
  mocks.findSiteSettings.mockResolvedValue({ email: "ventas@lionel.example" });

  render(await ContactLink());

  expect(
    screen
      .getByRole("link", { name: "ventas@lionel.example" })
      .getAttribute("href"),
  ).toBe("mailto:ventas@lionel.example");
});

test("when the settings cannot be read it shows plain text instead of failing the page", async () => {
  mocks.findSiteSettings.mockResolvedValue(null);

  render(await ContactLink());

  screen.getByText("nuestro email de contacto");
  expect(screen.queryByRole("link")).toBeNull();
});
