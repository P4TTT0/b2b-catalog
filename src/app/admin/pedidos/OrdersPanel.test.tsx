import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { getOrderList } from "@/orders/sentOrders";

import { OrdersPanel } from "./OrdersPanel";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const saved = vi.hoisted(() => ({ value: undefined as string | undefined }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (saved.value ? { value: saved.value } : undefined),
  }),
}));
vi.mock("@/orders/sentOrders", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/orders/sentOrders")>()),
  getOrderList: vi.fn(),
}));

const order = {
  id: "a",
  sentAt: "2026-11-16T17:32:00Z",
  client: { storeName: "Librería San Martín", businessName: "San Martín SRL" },
  products: 3,
  total: 1210,
};

beforeEach(() => {
  saved.value = undefined;
  router.push.mockReset();
  vi.mocked(getOrderList).mockReset();
  vi.mocked(getOrderList).mockResolvedValue({
    orders: [order],
    total: 45,
    pages: 9,
  });
});

// An async server component: awaited first, then rendered.
async function show(params: Record<string, string>) {
  render(await OrdersPanel({ searchParams: Promise.resolve(params) }));
}

test("lists every order in a titled table, each one linking to its page", async () => {
  await show({});

  expect(getOrderList).toHaveBeenCalledWith({
    page: 1,
    pageSize: 5,
    client: "",
    order: undefined,
  });
  screen.getByRole("heading", { name: /Todos los pedidos/ });
  for (const name of ["Fecha", "Cliente", "Artículos", "Total con IVA"]) {
    screen.getByRole("columnheader", { name });
  }
  const row = screen.getAllByRole("row")[1];
  within(row).getByText("Librería San Martín");
  within(row).getByText("San Martín SRL");
  within(row).getByText("3");
  expect(within(row).getByRole("link").getAttribute("href")).toBe("/pedidos/a");
});

test("a click on the date header sorts by date, oldest first, then newest first", async () => {
  await show({});
  fireEvent.click(screen.getByRole("button", { name: "Fecha" }));
  expect(router.push).toHaveBeenLastCalledWith("/admin/pedidos?orden=date", {
    scroll: false,
  });
  document.body.innerHTML = "";

  await show({ orden: "date" });
  expect(getOrderList).toHaveBeenLastCalledWith(
    expect.objectContaining({
      order: { column: "date", descending: false },
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Fecha" }));
  expect(router.push).toHaveBeenLastCalledWith("/admin/pedidos?orden=-date", {
    scroll: false,
  });
});

test("the page size comes from the address or the saved cookie, and the pager links keep the view", async () => {
  saved.value = "10";
  await show({ cliente: "San (Martín)", pagina: "2", "por-pagina": "30" });

  expect(getOrderList).toHaveBeenCalledWith({
    page: 2,
    pageSize: 30,
    client: "San Martín",
    order: undefined,
  });
  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe(
    "San Martín",
  );
  expect(
    screen.getByRole("link", { name: "Página 3" }).getAttribute("href"),
  ).toBe("/admin/pedidos?cliente=San+Mart%C3%ADn&por-pagina=30&pagina=3");
  expect(
    screen.getByRole("link", { name: "50 por página" }).getAttribute("href"),
  ).toBe("/admin/pedidos?cliente=San+Mart%C3%ADn&por-pagina=50");
});

test("a search that finds nothing says so", async () => {
  vi.mocked(getOrderList).mockResolvedValue({
    orders: [],
    total: 0,
    pages: 0,
  });

  await show({ cliente: "Nadie" });

  screen.getByText("No hay pedidos de clientes con “Nadie” en el nombre.");
});
