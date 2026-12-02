import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Pagination, pageSummary } from "@/catalog/Pagination";
import { formatPrice } from "@/catalog/price";
import { ListPanel } from "@/ui/ListPanel";

import { formatSentAt, plural } from "./order";
import { ORDERS_PAGE_SIZE, type OrderListPage } from "./sentOrders";

// The orders panel, the same for the client's own orders and the admin's every order. The admin's adds who sent each
// one (withClient) and its search (filters). Each order opens its page, where the note is.
export function OrderList({
  id,
  title,
  list,
  page,
  hrefFor,
  withClient = false,
  filters,
  empty,
}: {
  id: string;
  title: string;
  list: OrderListPage;
  page: number;
  hrefFor: (page: number) => string;
  withClient?: boolean;
  filters?: ReactNode;
  empty: string;
}) {
  return (
    <ListPanel
      id={id}
      title={title}
      count={String(list.total)}
      filters={filters}
      summary={pageSummary(
        page,
        ORDERS_PAGE_SIZE,
        list.orders.length,
        list.total,
      )}
      pagination={
        list.pages > 1 && (
          <Pagination
            page={page}
            pages={list.pages}
            PageLink={({ page, ...props }) => (
              <Link href={hrefFor(page)} {...props} />
            )}
          />
        )
      }
    >
      {list.orders.length === 0 ? (
        <p className="p-6 text-center text-muted">{empty}</p>
      ) : (
        <ul>
          {list.orders.map((order) => (
            <li
              key={order.id}
              className="border-b border-divider last:border-b-0"
            >
              <Link
                href={`/pedidos/${order.id}`}
                className="flex items-center gap-4 px-4 py-4 hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue sm:px-6"
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  {withClient && (
                    <>
                      <strong className="truncate text-lg text-navy">
                        {order.client.storeName}
                      </strong>
                      <span className="truncate text-small text-muted">
                        {order.client.businessName}
                      </span>
                    </>
                  )}
                  <span
                    className={
                      withClient ? "text-ink" : "text-lg font-bold text-navy"
                    }
                  >
                    {formatSentAt(order.sentAt)}
                  </span>
                  <span className="text-small text-muted">
                    {plural(order.products, "producto", "productos")}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <strong className="text-lg whitespace-nowrap text-navy">
                    {formatPrice(order.total)}
                  </strong>
                  <span className="text-small text-muted">con IVA</span>
                </div>
                <ChevronRight
                  aria-hidden="true"
                  className="size-5 flex-none text-navy"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ListPanel>
  );
}
