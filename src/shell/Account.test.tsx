import { act, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { DesktopAccount, MobileAccount } from "./Account";
import { AccountNotice } from "./AccountNotice";

vi.mock("next/navigation", () => ({
  usePathname: () => "/categorias/arte",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./actions", () => ({ logOut: vi.fn() }));
// ContactLink is an async server component, which the test renderer cannot run.
vi.mock("@/ui/ContactLink", () => ({
  ContactLink: () => (
    <a href="mailto:contacto@example.com">contacto@example.com</a>
  ),
}));

const guest: Viewer = { kind: "guest" };
const user = (status: "pending" | "approved" | "blocked"): Viewer => ({
  kind: "user",
  client: { status, businessName: "Librería San Martín" },
});
const unlinked: Viewer = { kind: "user", client: null };
const admin: Viewer = { kind: "admin" };

test("a guest sees one link to log in or register", async () => {
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(guest)} />),
  );

  expect(
    screen
      .getByRole("link", { name: "Ingresá o registrate" })
      .getAttribute("href"),
  ).toBe("/ingresar?next=%2Fcategorias%2Farte");
});

test("a client sees the business name as a menu that holds Salir", async () => {
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
  );
  const trigger = screen.getByRole("button", { name: "Librería San Martín" });

  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  trigger.click();
  await screen.findByRole("button", { name: "Salir" });
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
});

test("a client's menu shows the whole business name, which the header may cut short", async () => {
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
  );
  screen.getByRole("button", { name: "Librería San Martín" }).click();

  const signedIn = await screen.findByText("Ingresaste como");
  expect(signedIn.textContent).toContain("Librería San Martín");
});

test("a client's menu holds their orders and Salir, not the panel", async () => {
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
  );
  screen.getByRole("button", { name: "Librería San Martín" }).click();

  expect(
    (await screen.findByRole("link", { name: "Mis pedidos" })).getAttribute(
      "href",
    ),
  ).toBe("/pedidos");
  screen.getByRole("button", { name: "Salir" });
  expect(screen.queryByRole("link", { name: "Panel" })).toBeNull();
});

test("an admin sees Administrador as a menu with Panel and Salir", async () => {
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(admin)} />),
  );
  screen.getByRole("button", { name: "Administrador" }).click();

  expect(
    (await screen.findByRole("link", { name: "Panel" })).getAttribute("href"),
  ).toBe("/admin");
  screen.getByRole("button", { name: "Salir" });
});

test("on mobile an admin gets Panel and Salir, and Panel closes the menu", async () => {
  const onNavigate = vi.fn();
  await act(async () =>
    render(
      <MobileAccount viewer={Promise.resolve(admin)} onNavigate={onNavigate} />,
    ),
  );

  screen.getByText("Administrador");
  screen.getByRole("button", { name: "Salir" });
  const panel = screen.getByRole("link", { name: "Panel" });
  expect(panel.getAttribute("href")).toBe("/admin");

  panel.click();
  expect(onNavigate).toHaveBeenCalled();
});

test("on mobile a client gets the name, their orders and Salir; the order being built is left to the header's cart", async () => {
  const onNavigate = vi.fn();
  await act(async () =>
    render(
      <MobileAccount
        viewer={Promise.resolve(user("pending"))}
        onNavigate={onNavigate}
      />,
    ),
  );

  screen.getByText("Librería San Martín");
  screen.getByRole("button", { name: "Salir" });
  const orders = screen.getByRole("link", { name: "Mis pedidos" });
  expect(orders.getAttribute("href")).toBe("/pedidos");
  expect(screen.getAllByRole("link")).toHaveLength(1);

  orders.click();
  expect(onNavigate).toHaveBeenCalled();
});

test("on mobile a guest gets the way in", async () => {
  await act(async () =>
    render(
      <MobileAccount viewer={Promise.resolve(guest)} onNavigate={() => {}} />,
    ),
  );

  screen.getByRole("link", { name: "Ingresá o registrate" });
});

test("a pending client sees the review strip", async () => {
  render(await AccountNotice({ viewer: Promise.resolve(user("pending")) }));

  expect(screen.getByRole("status").textContent).toBe(
    "Tu cuenta está en revisión. Te avisamos por email cuando esté aprobada.",
  );
});

test("a user without a client row sees a generic notice with the distributor email", async () => {
  render(await AccountNotice({ viewer: Promise.resolve(unlinked) }));

  expect(screen.getByRole("status").textContent).toContain("no ves precios");
  screen.getByRole("link", { name: /@/ });
});

test("a client blocked mid-session sees the blocked strip", async () => {
  render(await AccountNotice({ viewer: Promise.resolve(user("blocked")) }));

  expect(screen.getByRole("status").textContent).toContain(
    "Tu cuenta está bloqueada.",
  );
  screen.getByRole("link", { name: /@/ });
});

test.each([guest, user("approved"), admin])(
  "guests, approved clients and admins see no strip",
  async (viewer) => {
    expect(await AccountNotice({ viewer: Promise.resolve(viewer) })).toBeNull();
  },
);
