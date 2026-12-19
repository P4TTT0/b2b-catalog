import {
  isValidElement,
  Suspense,
  type ReactElement,
  type ReactNode,
} from "react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";
import { OrderList } from "@/orders/OrderList";
import { getOrderList } from "@/orders/sentOrders";

import MyOrdersPage from "./page";

const mocks = vi.hoisted(() => ({ viewer: { kind: "guest" } as Viewer }));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/orders/sentOrders", () => ({
  getOrderList: vi.fn(async () => ({ orders: [], total: 0, pages: 0 })),
}));

const client: Viewer = {
  kind: "user",
  client: {
    status: "approved",
    businessName: "Librería San Martín",
    minimumRequired: false,
  },
};

beforeEach(() => {
  mocks.viewer = { kind: "guest" };
  vi.mocked(getOrderList).mockClear();
});

function findSuspense(node: ReactNode): ReactElement | undefined {
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  if (node.type === Suspense) return node;
  for (const child of [node.props.children].flat()) {
    const found = findSuspense(child);
    if (found) return found;
  }
  return undefined;
}

// The orders are read by an async server component, which the test renderer cannot run: call it directly.
async function visit(pagina?: string) {
  const page = MyOrdersPage({
    searchParams: Promise.resolve(pagina ? { pagina } : {}),
  } as Parameters<typeof MyOrdersPage>[0]);
  const orders = (findSuspense(page)!.props as { children: ReactElement })
    .children as ReactElement<object, (props: object) => Promise<ReactNode>>;
  return orders.type(orders.props) as Promise<
    ReactElement<{ page: number; hrefFor: (page: number) => string }>
  >;
}

test("a client sees the list of their orders, on the page the URL asks for", async () => {
  mocks.viewer = client;

  const list = await visit("2");

  expect(list.type).toBe(OrderList);
  expect(getOrderList).toHaveBeenCalledWith({ page: 2 });
  expect(list.props.page).toBe(2);
  expect(list.props.hrefFor(1)).toBe("/pedidos");
  expect(list.props.hrefFor(3)).toBe("/pedidos?pagina=3");
});

test("a guest logs in and comes back", async () => {
  await expect(visit()).rejects.toThrow("redirect:/ingresar?next=%2Fpedidos");
  expect(getOrderList).not.toHaveBeenCalled();
});

test("the admin, who would read every order here, is sent to the panel's orders", async () => {
  mocks.viewer = { kind: "admin" };

  await expect(visit()).rejects.toThrow("redirect:/admin/pedidos");
  expect(getOrderList).not.toHaveBeenCalled();
});
