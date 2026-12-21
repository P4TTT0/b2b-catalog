import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";
import type { AdminClient } from "./adminClients";
import { ClientsPanel } from "./ClientsPanel";

const mocks = vi.hoisted(() => ({
  getClientsPanel: vi.fn(),
  approveClient: vi.fn(),
  blockClient: vi.fn(),
  unblockClient: vi.fn(),
  setMinimumRequired: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./adminClients", () => ({ getClientsPanel: mocks.getClientsPanel }));
vi.mock("./actions", () => ({
  approveClient: mocks.approveClient,
  blockClient: mocks.blockClient,
  unblockClient: mocks.unblockClient,
  setMinimumRequired: mocks.setMinimumRequired,
}));

const pendingClient = (n: number): AdminClient => ({
  id: `p${n}`,
  storeName: `Pendiente ${n}`,
  city: "Rosario",
  taxId: "20123456786",
  createdAt: new Date().toISOString(),
});

function panel(overrides = {}) {
  return {
    pending: [pendingClient(1), pendingClient(2)],
    pendingTotal: 2,
    counts: { approved: 4, blocked: 1 },
    listed: [
      {
        id: "a1",
        storeName: "Librería Sol",
        city: "La Plata",
        minimumRequired: true,
      },
      {
        id: "a2",
        storeName: "Papelera Luna",
        city: "Córdoba",
        minimumRequired: false,
      },
    ],
    ...overrides,
  };
}

const renderPanel = async (search: Record<string, string> = {}) =>
  render(await ClientsPanel({ searchParams: Promise.resolve(search) }), {
    wrapper: ActionHintProvider,
  });

// Sonner keeps its toasts in module state: one test's toasts would show in the next.
afterEach(() => {
  vi.useRealTimers();
  toast.dismiss();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getClientsPanel.mockResolvedValue(panel());
});

test("pending clients are cards with store, city, CUIT and both actions", async () => {
  await renderPanel();

  screen.getByRole("heading", { level: 1, name: "Clientes" });
  screen.getByText(
    "Aprobá a los comercios nuevos y administrá los que ya tenés.",
  );
  screen.getByRole("heading", { level: 2, name: "Para aprobar" });
  screen.getByText("2 en espera");
  const cards = screen.getAllByRole("article");
  expect(cards).toHaveLength(2);
  const first = within(cards[0]);
  first.getByRole("heading", { name: "Pendiente 1" });
  first.getByText("Rosario");
  first.getByText("Hoy");
  first.getByText("20-12345678-6");
  first.getByRole("button", { name: "Aprobar" });
  first.getByRole("button", { name: "Bloquear" });
});

test("each card and each row links to the client's data", async () => {
  await renderPanel();

  const links = screen.getAllByRole("link", { name: "Ver datos" });
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/admin/clientes/p1",
    "/admin/clientes/p2",
    "/admin/clientes/a1",
    "/admin/clientes/a2",
  ]);
});

test("the chip counts every pending client, not only the cards shown", async () => {
  mocks.getClientsPanel.mockResolvedValue(
    panel({ pending: [1, 2, 3].map(pendingClient), pendingTotal: 8 }),
  );
  await renderPanel();

  expect(screen.getAllByRole("article")).toHaveLength(3);
  screen.getByText("8 en espera");
});

test("with nobody pending it shows the empty state", async () => {
  mocks.getClientsPanel.mockResolvedValue(
    panel({ pending: [], pendingTotal: 0 }),
  );
  await renderPanel();

  screen.getByText("No hay comercios esperando aprobación.");
  expect(screen.queryByRole("article")).toBeNull();
  expect(screen.queryByText(/en espera$/)).toBeNull();
});

test("the list shows approved clients by default, each with a Bloquear action and the counts in the filters", async () => {
  await renderPanel();

  expect(mocks.getClientsPanel).toHaveBeenCalledWith("approved");
  const approved = screen.getByRole("link", { name: "Aprobados 4" });
  expect(approved.getAttribute("aria-current")).toBe("true");
  expect(
    screen.getByRole("link", { name: "Bloqueados 1" }).getAttribute("href"),
  ).toBe("/admin?estado=bloqueados");
  const rows = within(screen.getByRole("region", { name: "Tabla de clientes" }))
    .getAllByRole("row")
    .slice(1);
  expect(rows).toHaveLength(2);
  within(rows[0]).getByText("Librería Sol");
  within(rows[0]).getByText("La Plata");
  within(rows[0]).getByRole("button", { name: "Bloquear" });
});

test("the list is a table: the minimum switch is named by its header, not repeated in each row", async () => {
  await renderPanel();

  const table = within(
    screen.getByRole("region", { name: "Tabla de clientes" }),
  );
  expect(
    table
      .getAllByRole("columnheader")
      .map((header) => header.getAttribute("aria-label")),
  ).toEqual(["Cliente", "Ciudad", "Monto mínimo requerido", "Acciones"]);
  expect(table.getAllByText("Monto mínimo requerido")).toHaveLength(1);
  expect(
    table
      .getAllByRole("switch")
      .map((toggle) => toggle.getAttribute("aria-label")),
  ).toEqual([
    "Monto mínimo requerido para Librería Sol",
    "Monto mínimo requerido para Papelera Luna",
  ]);
});

test("the list is sorted and paged by the address: ?orden=, ?pagina= and ?por-pagina=", async () => {
  const names = ["Ana", "Beto", "Cora", "Dora", "Eva", "Fede", "Gina"];
  mocks.getClientsPanel.mockResolvedValue(
    panel({
      listed: names.map((storeName, n) => ({
        id: `c${n}`,
        storeName,
        city: `Ciudad ${n}`,
        minimumRequired: false,
      })),
    }),
  );
  await renderPanel({ orden: "-city", pagina: "2" });

  const rows = within(screen.getByRole("region", { name: "Tabla de clientes" }))
    .getAllByRole("row")
    .slice(1);
  expect(
    rows.map(
      (row) => within(row).getByRole("cell", { name: /^Ciudad/ }).textContent,
    ),
  ).toEqual(["Ciudad 1", "Ciudad 0"]);
  screen.getByText("6–7 de 7");
  expect(
    screen.getByRole("link", { name: "10 por página" }).getAttribute("href"),
  ).toBe("/admin?orden=-city&por-pagina=10");
});

test("?estado=bloqueados lists blocked clients, each with a Desbloquear action", async () => {
  mocks.getClientsPanel.mockResolvedValue(
    panel({
      listed: [
        {
          id: "b1",
          storeName: "Kiosco Norte",
          city: "Salta",
          minimumRequired: false,
        },
      ],
    }),
  );
  await renderPanel({ estado: "bloqueados" });

  expect(mocks.getClientsPanel).toHaveBeenCalledWith("blocked");
  expect(
    screen
      .getByRole("link", { name: "Bloqueados 1" })
      .getAttribute("aria-current"),
  ).toBe("true");
  screen.getByText("Kiosco Norte");
  screen.getByRole("button", { name: "Desbloquear" });
});

test("approving a card calls the action with its id and confirms it", async () => {
  mocks.approveClient.mockResolvedValue({
    ok: true,
    message: "Pendiente 2 quedó aprobado.",
  });
  await renderPanel();

  fireEvent.click(
    within(screen.getAllByRole("article")[1]).getByRole("button", {
      name: "Aprobar",
    }),
  );

  expect(mocks.approveClient).toHaveBeenCalledWith("p2");
  await screen.findByText("Pendiente 2 quedó aprobado.");
});

test("blocking a card and unblocking a row call their own actions", async () => {
  mocks.blockClient.mockResolvedValue({ ok: true, message: "ok" });
  mocks.unblockClient.mockResolvedValue({ ok: true, message: "ok" });
  await renderPanel();
  fireEvent.click(
    within(screen.getAllByRole("article")[0]).getByRole("button", {
      name: "Bloquear",
    }),
  );
  expect(mocks.blockClient).toHaveBeenCalledWith("p1");

  mocks.getClientsPanel.mockResolvedValue(
    panel({ listed: [{ id: "b1", storeName: "Kiosco Norte", city: "Salta" }] }),
  );
  render(
    await ClientsPanel({
      searchParams: Promise.resolve({ estado: "bloqueados" }),
    }),
    { wrapper: ActionHintProvider },
  );
  fireEvent.click(screen.getByRole("button", { name: "Desbloquear" }));
  expect(mocks.unblockClient).toHaveBeenCalledWith("b1");
});

test("each client row has a switch for the minimum order, showing its state", async () => {
  await renderPanel();

  const sol = screen.getByRole("switch", {
    name: "Monto mínimo requerido para Librería Sol",
  });
  const luna = screen.getByRole("switch", {
    name: "Monto mínimo requerido para Papelera Luna",
  });
  expect(sol.getAttribute("aria-checked")).toBe("true");
  expect(luna.getAttribute("aria-checked")).toBe("false");
});

test("flipping the switch saves it, and goes back if the save fails", async () => {
  mocks.setMinimumRequired.mockResolvedValue({ ok: false, message: "no" });
  await renderPanel();
  const luna = screen.getByRole("switch", {
    name: "Monto mínimo requerido para Papelera Luna",
  });

  fireEvent.click(luna);

  expect(mocks.setMinimumRequired).toHaveBeenCalledWith("a2", true);
  expect(luna.getAttribute("aria-checked")).toBe("true");
  await waitFor(() => expect(luna.getAttribute("aria-checked")).toBe("false"));
});

test("a saved switch stays on", async () => {
  mocks.setMinimumRequired.mockResolvedValue({ ok: true, message: "ok" });
  await renderPanel();
  const luna = screen.getByRole("switch", {
    name: "Monto mínimo requerido para Papelera Luna",
  });

  fireEvent.click(luna);

  await waitFor(() => expect(mocks.setMinimumRequired).toHaveBeenCalled());
  expect(luna.getAttribute("aria-checked")).toBe("true");
});

const BLOCK_HINT =
  "Un cliente bloqueado no puede ingresar ni ver precios. Lo podés desbloquear cuando quieras.";

test("Bloquear explains its consequence in a tooltip, on a card and on a row", async () => {
  await renderPanel();
  const card = within(screen.getAllByRole("article")[0]);
  const row = within(screen.getAllByRole("row")[1]);

  fireEvent.focus(card.getByRole("button", { name: "Bloquear" }));
  expect((await screen.findByRole("tooltip")).textContent).toBe(BLOCK_HINT);

  fireEvent.blur(card.getByRole("button", { name: "Bloquear" }));
  await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
  fireEvent.focus(row.getByRole("button", { name: "Bloquear" }));
  expect((await screen.findByRole("tooltip")).textContent).toBe(BLOCK_HINT);
});

test("Desbloquear explains its consequence in a tooltip", async () => {
  mocks.getClientsPanel.mockResolvedValue(
    panel({ listed: [{ id: "b1", storeName: "Kiosco Norte", city: "Salta" }] }),
  );
  await renderPanel({ estado: "bloqueados" });

  fireEvent.focus(screen.getByRole("button", { name: "Desbloquear" }));

  expect((await screen.findByRole("tooltip")).textContent).toBe(
    "Al desbloquearlo, vuelve a poder ingresar y ver precios.",
  );
});

test("a failed action shows its error", async () => {
  mocks.approveClient.mockResolvedValue({
    ok: false,
    message: "No pudimos guardar el cambio.",
  });
  await renderPanel();

  fireEvent.click(screen.getAllByRole("button", { name: "Aprobar" })[0]);

  await screen.findByText("No pudimos guardar el cambio.");
});

test("a rejected action (network failure) shows the generic failure message", async () => {
  mocks.approveClient.mockRejectedValue(new Error("fetch failed"));
  await renderPanel();

  fireEvent.click(screen.getAllByRole("button", { name: "Aprobar" })[0]);

  await screen.findByText(
    "No pudimos guardar el cambio. Probá de nuevo en unos minutos.",
  );
});

test("the confirmation has a close button that dismisses it", async () => {
  mocks.approveClient.mockResolvedValue({ ok: true, message: "Listo." });
  await renderPanel();
  fireEvent.click(screen.getAllByRole("button", { name: "Aprobar" })[0]);
  await screen.findByText("Listo.");

  fireEvent.click(screen.getByRole("button", { name: "Cerrar aviso" }));

  await waitFor(() => expect(screen.queryByText("Listo.")).toBeNull());
});

test("the confirmation dismisses itself after a few seconds, but not while the keyboard focus is on it", async () => {
  mocks.approveClient.mockResolvedValue({ ok: true, message: "Listo." });
  await renderPanel();
  vi.useFakeTimers();
  await act(async () => {
    fireEvent.click(screen.getAllByRole("button", { name: "Aprobar" })[0]);
  });
  act(() => {
    vi.advanceTimersByTime(0);
  });
  const close = screen.getByRole("button", { name: "Cerrar aviso" });

  act(() => {
    close.focus();
    vi.advanceTimersByTime(10000);
  });
  expect(screen.queryByText("Listo.")).not.toBeNull();

  act(() => {
    close.blur();
    vi.advanceTimersByTime(4900);
  });
  expect(screen.queryByText("Listo.")).not.toBeNull();
  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(screen.queryByText("Listo.")).toBeNull();
});

test("a failed action shows the error variant of the toast", async () => {
  mocks.approveClient.mockResolvedValue({ ok: false, message: "Falló." });
  await renderPanel();
  fireEvent.click(screen.getAllByRole("button", { name: "Aprobar" })[0]);

  const message = await screen.findByText("Falló.");
  expect(
    message.closest("div")?.querySelector("svg")?.getAttribute("class"),
  ).toContain("text-error");
});
