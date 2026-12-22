import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";
import type { ClientDetail } from "./adminClients";
import { ClientDetailView } from "./ClientDetailView";

const mocks = vi.hoisted(() => ({
  getClientDetail: vi.fn(),
  approveClient: vi.fn(),
  blockClient: vi.fn(),
  unblockClient: vi.fn(),
  setMinimumRequired: vi.fn(),
}));
vi.mock("./adminClients", () => ({ getClientDetail: mocks.getClientDetail }));
vi.mock("./actions", () => ({
  approveClient: mocks.approveClient,
  blockClient: mocks.blockClient,
  unblockClient: mocks.unblockClient,
  setMinimumRequired: mocks.setMinimumRequired,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const ID = "00000000-0000-0000-0000-00000000000a";

const detail = (overrides: Partial<ClientDetail> = {}): ClientDetail => ({
  id: ID,
  status: "approved",
  businessName: "Don Bosco Papelería S.R.L.",
  storeName: "Papelería Don Bosco",
  taxId: "30711223345",
  contactName: "Ricardo Paz",
  phone: "221 455-6070",
  email: "ventas@donbosco.example",
  address: "Calle 7 N.º 1.240",
  city: "La Plata",
  postalCode: "B1900",
  // 13:05 UTC is 10:05 in Argentina.
  createdAt: "2026-11-03T13:05:00Z",
  approvedAt: "2026-11-04T12:10:00Z",
  updatedAt: "2026-11-04T12:10:00Z",
  minimumRequired: false,
  ...overrides,
});

const renderDetail = async (id = ID) =>
  render(await ClientDetailView({ params: Promise.resolve({ id }) }), {
    wrapper: ActionHintProvider,
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getClientDetail.mockResolvedValue(detail());
});

function rowValue(label: string) {
  return screen.getByText(label).nextElementSibling?.textContent;
}

test("shows the client's data in titled groups, with dates in Argentine time", async () => {
  await renderDetail();

  expect(mocks.getClientDetail).toHaveBeenCalledWith(ID);
  screen.getByRole("heading", { level: 1, name: "Papelería Don Bosco" });
  screen.getByText("Aprobado");
  for (const group of ["Comercio", "Contacto", "Dirección", "Cuenta"]) {
    screen.getByRole("heading", { level: 2, name: group });
  }
  expect(rowValue("Razón social")).toBe("Don Bosco Papelería S.R.L.");
  expect(rowValue("Nombre del comercio")).toBe("Papelería Don Bosco");
  expect(rowValue("CUIT")).toBe("30-71122334-5");
  expect(rowValue("Nombre")).toBe("Ricardo Paz");
  expect(rowValue("Teléfono")).toBe("221 455-6070");
  expect(rowValue("Email")).toBe("ventas@donbosco.example");
  expect(rowValue("Calle y número")).toBe("Calle 7 N.º 1.240");
  expect(rowValue("Ciudad")).toBe("La Plata");
  expect(rowValue("Código postal")).toBe("B1900");
  expect(rowValue("Alta")).toBe("03/11/2026, 10:05");
  expect(rowValue("Aprobación")).toBe("04/11/2026, 09:10");
  expect(rowValue("Última actualización")).toBe("04/11/2026, 09:10");
  expect(
    screen.getByRole("link", { name: "Clientes" }).getAttribute("href"),
  ).toBe("/admin");
});

test("a pending client can be approved or blocked", async () => {
  mocks.getClientDetail.mockResolvedValue(
    detail({ status: "pending", approvedAt: null }),
  );
  mocks.approveClient.mockResolvedValue({
    ok: true,
    message: "Papelería Don Bosco quedó aprobado.",
  });
  await renderDetail();

  screen.getByText("Pendiente", { selector: "header span" });
  expect(rowValue("Aprobación")).toBe("Pendiente");
  const approve = screen.getByRole("button", { name: "Aprobar" });
  screen.getByRole("button", { name: "Bloquear" });
  expect(approve.getAttribute("aria-describedby")).toBeNull();

  fireEvent.click(approve);

  expect(mocks.approveClient).toHaveBeenCalledWith(ID);
  await screen.findByText("Papelería Don Bosco quedó aprobado.");
});

test("an approved client can be blocked, with the consequence in a tooltip", async () => {
  mocks.blockClient.mockResolvedValue({ ok: true, message: "Bloqueado." });
  await renderDetail();

  expect(screen.queryByRole("button", { name: "Aprobar" })).toBeNull();
  const block = screen.getByRole("button", { name: "Bloquear" });
  fireEvent.focus(block);
  expect((await screen.findByRole("tooltip")).textContent).toBe(
    "Un cliente bloqueado no puede ingresar ni ver precios. Lo podés desbloquear cuando quieras.",
  );
  fireEvent.click(block);

  expect(mocks.blockClient).toHaveBeenCalledWith(ID);
  await screen.findByText("Bloqueado.");
});

test("a blocked client can be unblocked", async () => {
  mocks.getClientDetail.mockResolvedValue(detail({ status: "blocked" }));
  mocks.unblockClient.mockResolvedValue({ ok: true, message: "Listo." });
  await renderDetail();

  const status = within(screen.getByRole("banner"));
  status.getByText("Bloqueado");
  expect(screen.queryByRole("button", { name: "Bloquear" })).toBeNull();
  const unblock = screen.getByRole("button", { name: "Desbloquear" });
  fireEvent.focus(unblock);
  expect((await screen.findByRole("tooltip")).textContent).toBe(
    "Al desbloquearlo, vuelve a poder ingresar y ver precios.",
  );
  fireEvent.click(unblock);

  expect(mocks.unblockClient).toHaveBeenCalledWith(ID);
  await screen.findByText("Listo.");
});

test("a client that does not exist answers 404", async () => {
  mocks.getClientDetail.mockResolvedValue(null);

  await expect(renderDetail("nope")).rejects.toThrow("NEXT_NOT_FOUND");
});

test("the minimum order switch shows whether this client must reach it", async () => {
  mocks.getClientDetail.mockResolvedValue(detail({ minimumRequired: true }));

  await renderDetail();

  expect(
    screen
      .getByRole("switch", {
        name: "Monto mínimo requerido para Papelería Don Bosco",
      })
      .getAttribute("aria-checked"),
  ).toBe("true");
});
