import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { DesktopAccount, MobileAccount } from "./Account";
import { AccountNotice } from "./AccountNotice";

vi.mock("next/navigation", () => ({
  usePathname: () => "/categorias/arte",
  useSearchParams: () => new URLSearchParams(),
}));
const actions = vi.hoisted(() => ({
  logOut: vi.fn(),
  loadAccountSummary: vi.fn(),
}));
vi.mock("./actions", () => actions);
// A block body: a function returned from a hook runs as its teardown, and the mock would be called after each test.
beforeEach(() => {
  actions.loadAccountSummary.mockResolvedValue(null);
});
afterEach(() => vi.useRealTimers());
// ContactLink is an async server component, which the test renderer cannot run.
vi.mock("@/ui/ContactLink", () => ({
  ContactLink: () => (
    <a href="mailto:contacto@example.com">contacto@example.com</a>
  ),
}));

const guest: Viewer = { kind: "guest" };
const user = (status: "pending" | "approved" | "blocked"): Viewer => ({
  kind: "user",
  client: {
    status,
    businessName: "Librería San Martín",
    minimumRequired: false,
  },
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

test("a client's menu opens on hover and closes when the pointer leaves", async () => {
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
  );
  const trigger = screen.getByRole("button", { name: "Librería San Martín" });

  fireEvent.mouseEnter(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  await screen.findByRole("button", { name: "Salir" });

  fireEvent.mouseLeave(trigger);
  await waitFor(() =>
    expect(trigger.getAttribute("aria-expanded")).toBe("false"),
  );
});

test("from the keyboard the account button toggles the panel", async () => {
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
  );
  const trigger = screen.getByRole("button", { name: "Librería San Martín" });

  fireEvent.click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

test("an approved client's panel shows the order being built against the minimum, and the last order sent", async () => {
  actions.loadAccountSummary.mockResolvedValue({
    kind: "client",
    cart: { products: 20, net: 98400, total: 119064 },
    minOrderNet: 130000,
    lastOrder: {
      id: "o1",
      sentAt: "2026-11-12T15:00:00Z",
      client: { storeName: "San Martín", businessName: "Librería San Martín" },
      products: 34,
      total: 412580,
    },
  });
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
  );
  fireEvent.click(screen.getByRole("button", { name: "Librería San Martín" }));

  const current = await screen.findByRole("region", {
    name: "Tu pedido en curso",
  });
  expect(current.textContent).toContain("20 productos");
  expect(current.textContent).toMatch(/Te faltan \$\s?31\.600,00 \+ IVA/);
  expect(
    within(current)
      .getByRole("link", { name: "Ir al carrito" })
      .getAttribute("href"),
  ).toBe("/pedido");
  const last = screen.getByRole("region", { name: "Tu último pedido" });
  expect(last.textContent).toContain("12 de noviembre de 2026");
  expect(
    within(last)
      .getByRole("link", { name: /Ver el pedido/ })
      .getAttribute("href"),
  ).toBe("/pedidos/o1");
  expect(
    screen.getByRole("link", { name: /Mis pedidos/ }).getAttribute("href"),
  ).toBe("/pedidos");
  // The panel shows the whole business name, which the header may cut short.
  expect(screen.getByText(/Tu cuenta/).textContent).toContain(
    "Librería San Martín",
  );
});

test("an approved client with an empty cart and no orders is sent to the catalog", async () => {
  actions.loadAccountSummary.mockResolvedValue({
    kind: "client",
    cart: { products: 0, net: 0, total: 0 },
    minOrderNet: 130000,
    lastOrder: null,
  });
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
  );
  fireEvent.click(screen.getByRole("button", { name: "Librería San Martín" }));

  await screen.findByText("Tu pedido está vacío.");
  expect(
    screen.getByRole("link", { name: /Ver el catálogo/ }).getAttribute("href"),
  ).toBe("/categorias");
  screen.getByText("Todavía no enviaste pedidos.");
});

test("a client at the minimum is told so", async () => {
  actions.loadAccountSummary.mockResolvedValue({
    kind: "client",
    cart: { products: 3, net: 130000, total: 157300 },
    minOrderNet: 130000,
    lastOrder: null,
  });
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
  );
  fireEvent.click(screen.getByRole("button", { name: "Librería San Martín" }));

  await screen.findByText("Ya llegaste al pedido mínimo.");
  expect(screen.queryByText(/Te faltan/)).toBeNull();
});

// An empty answer means the session expired or the account lost its prices meanwhile.
test.each(["empty", "failed"])(
  "an answer that comes back %s shows the error instead of the placeholders",
  async (answer) => {
    if (answer === "failed") {
      actions.loadAccountSummary.mockRejectedValueOnce(new Error("offline"));
    }
    await act(async () =>
      render(<DesktopAccount viewer={Promise.resolve(user("approved"))} />),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Librería San Martín" }),
    );

    await screen.findByText(/No pudimos cargar tu pedido/);
  },
);

test("a request with no answer in 10 seconds shows the error, and reopening does not ask again meanwhile", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  actions.loadAccountSummary.mockReturnValue(new Promise(() => {}));
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(admin)} />),
  );
  const trigger = screen.getByRole("button", { name: "Administrador" });
  fireEvent.click(trigger);
  screen.getByText("Cargando el resumen del panel");

  await act(async () => vi.advanceTimersByTime(10_000));
  screen.getByText(/No pudimos cargar el resumen del panel/);

  fireEvent.click(trigger);
  fireEvent.click(trigger);
  expect(actions.loadAccountSummary).toHaveBeenCalledTimes(1);
});

test.each(["pending", "blocked"] as const)(
  "a %s client's panel shows its status, never asks for prices",
  async (status) => {
    actions.loadAccountSummary.mockClear();
    await act(async () =>
      render(<DesktopAccount viewer={Promise.resolve(user(status))} />),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Librería San Martín" }),
    );

    screen.getByText(/Tu cuenta está (en revisión|bloqueada)/);
    screen.getByRole("button", { name: "Salir" });
    expect(screen.queryByText(/\$/)).toBeNull();
    expect(actions.loadAccountSummary).not.toHaveBeenCalled();
  },
);

test("an admin's panel links to the panel and its sections, with what waits in each", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-03T15:00:00Z") });
  actions.loadAccountSummary.mockResolvedValue({
    kind: "admin",
    pendingClients: 3,
    ordersToday: 5,
    lastOrderAt: "2026-12-03T14:20:00Z",
    unfiled: 48,
    minOrderNet: 130000,
  });
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(admin)} />),
  );
  fireEvent.click(screen.getByRole("button", { name: "Administrador" }));

  const clients = await screen.findByRole("link", { name: /Clientes/ });
  expect(clients.getAttribute("href")).toBe("/admin");
  expect(clients.textContent).toContain("3 esperan aprobación");
  expect(screen.getByRole("link", { name: /Pedidos/ }).textContent).toContain(
    "5 hoy · último hace 40 min",
  );
  const catalog = screen.getByRole("link", { name: /Catálogo/ });
  expect(catalog.textContent).toContain("48 productos sin categoría");
  expect(catalog.getAttribute("href")).toBe(
    "/admin/catalogo?filtro=sin-categoria",
  );
  expect(
    screen.getByRole("link", { name: /Configuración/ }).textContent,
  ).toMatch(/Mínimo: \$\s?130\.000 \+ IVA/);
  expect(
    screen.getByRole("link", { name: /Ir al panel/ }).getAttribute("href"),
  ).toBe("/admin");
  screen.getByRole("button", { name: "Salir" });
});

test("with nothing waiting, the admin's tiles say so without a count", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-03T15:00:00Z") });
  actions.loadAccountSummary.mockResolvedValue({
    kind: "admin",
    pendingClients: 0,
    ordersToday: 0,
    lastOrderAt: "2026-12-03T12:30:00Z",
    unfiled: 0,
    minOrderNet: 130000,
  });
  await act(async () =>
    render(<DesktopAccount viewer={Promise.resolve(admin)} />),
  );
  fireEvent.click(screen.getByRole("button", { name: "Administrador" }));

  const clients = await screen.findByRole("link", { name: /Clientes/ });
  expect(clients.textContent).toBe("ClientesNinguno espera aprobación");
  expect(screen.getByRole("link", { name: /Pedidos/ }).textContent).toContain(
    "Ninguno hoy · último hace 2 h",
  );
  expect(
    screen.getByRole("link", { name: /Catálogo/ }).getAttribute("href"),
  ).toBe("/admin/catalogo");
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
