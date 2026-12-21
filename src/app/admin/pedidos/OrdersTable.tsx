"use client";

import Link from "next/link";

import { formatPrice } from "@/catalog/price";
import { formatSentAt } from "@/orders/sentAt";
import type { OrderSummary } from "@/orders/sentOrders";
import { DataTable, type Column } from "@/ui/DataTable";

import {
  ORDERS_TABLE_ID,
  ordersHref,
  type OrdersOrder,
  type OrdersQuery,
} from "./ordersQuery";

const orderHref = (order: OrderSummary) => `/pedidos/${order.id}`;

// The date is the real link, for the keyboard; a click anywhere on the row opens the order too (`rowHref`).
const columns: Column<OrderSummary>[] = [
  {
    id: "date",
    header: "Fecha",
    width: 180,
    sortable: true,
    cell: (order) => (
      <Link href={orderHref(order)} className="font-bold text-navy inline-link">
        {formatSentAt(order.sentAt)}
      </Link>
    ),
  },
  {
    id: "client",
    header: "Cliente",
    cell: (order) => (
      <>
        <strong className="block truncate text-navy">
          {order.client.storeName}
        </strong>
        <span className="block truncate text-small text-muted">
          {order.client.businessName}
        </span>
      </>
    ),
  },
  {
    id: "products",
    header: "Artículos",
    align: "right",
    width: 120,
    cell: (order) => order.products,
  },
  {
    id: "total",
    header: "Total con IVA",
    align: "right",
    width: 160,
    sortable: true,
    cell: (order) => (
      <strong className="whitespace-nowrap text-navy">
        {formatPrice(order.total)}
      </strong>
    ),
  },
];

export function OrdersTable({
  orders,
  query,
  empty,
}: {
  orders: OrderSummary[];
  // The view the rows belong to: the sort links keep it.
  query: OrdersQuery;
  empty: string;
}) {
  return (
    <DataTable
      id={ORDERS_TABLE_ID}
      label="Pedidos"
      columns={columns}
      rows={orders}
      rowId={(order) => order.id}
      sort={
        query.order && {
          id: query.order.column,
          descending: query.order.descending,
        }
      }
      sortHref={(id, next) =>
        ordersHref({
          ...query,
          order: next && {
            column: id as OrdersOrder["column"],
            descending: next.descending,
          },
          page: 1,
        })
      }
      rowHref={orderHref}
      empty={<p className="p-6 text-center text-muted">{empty}</p>}
    />
  );
}
