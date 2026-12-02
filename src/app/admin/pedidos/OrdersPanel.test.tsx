import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { getOrderList } from "@/orders/sentOrders";

import { OrdersPanel } from "./OrdersPanel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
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
  vi.mocked(getOrderList).mockReset();
  vi.mocked(getOrderList).mockResolvedValue({
    orders: [order],
    total: 45,
    pages: 3,
  });
});

// An async server component: awaited first, then rendered.
async function show(params: Record<string, string>) {
  render(await OrdersPanel({ searchParams: Promise.resolve(params) }));
}

test("lists every order with who sent it", async () => {
  await show({});

  expect(getOrderList).toHaveBeenCalledWith({ page: 1, client: "" });
  screen.getByRole("heading", { name: /Todos los pedidos/ });
  screen.getByText("Librería San Martín");
});

test("searches by client, cleaned for the filter, and the pages keep the search", async () => {
  await show({ cliente: "San (Martín)", pagina: "2" });

  expect(getOrderList).toHaveBeenCalledWith({ page: 2, client: "San Martín" });
  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe(
    "San Martín",
  );
  expect(
    screen.getByRole("link", { name: "Página 3" }).getAttribute("href"),
  ).toBe("/admin/pedidos?cliente=San+Mart%C3%ADn&pagina=3");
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
