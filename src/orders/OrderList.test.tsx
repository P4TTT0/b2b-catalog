import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { OrderList } from "./OrderList";
import type { OrderListPage, OrderSummary } from "./sentOrders";

const order = (id: string, overrides: Partial<OrderSummary> = {}) => ({
  id,
  sentAt: "2026-11-16T17:32:00Z",
  client: { storeName: "Librería San Martín", businessName: "San Martín SRL" },
  products: 3,
  total: 36307.26,
  ...overrides,
});

const show = (list: OrderListPage, props: { page?: number } = {}) =>
  render(
    <OrderList
      id="orders"
      title="Pedidos enviados"
      list={list}
      page={props.page ?? 1}
      hrefFor={(page) => `/pedidos?pagina=${page}`}
      empty="Todavía no hiciste pedidos."
    />,
  );

test("each order shows when it was sent, its products and its total, and opens its page", () => {
  show({
    orders: [order("a"), order("b", { products: 1 })],
    total: 2,
    pages: 1,
  });

  const [first, second] = screen.getAllByRole("link");
  expect(first.getAttribute("href")).toBe("/pedidos/a");
  expect(first.textContent).toContain("16/11/26");
  expect(first.textContent).toContain("3 productos");
  expect(first.textContent).toContain("36.307,26");
  expect(second.textContent).toContain("1 producto");
});

test("without orders it says so", () => {
  show({ orders: [], total: 0, pages: 0 });

  screen.getByText("Todavía no hiciste pedidos.");
  expect(screen.queryByRole("navigation", { name: "Páginas" })).toBeNull();
});

test("more than one page brings the page links", () => {
  show({ orders: [order("a")], total: 45, pages: 3 }, { page: 2 });

  const pages = screen.getByRole("navigation", { name: "Páginas" });
  expect(
    within(pages).getByRole("link", { name: "Página 3" }).getAttribute("href"),
  ).toBe("/pedidos?pagina=3");
});
