import { cookies } from "next/headers";

import { pageSummary } from "@/catalog/Pagination";
import { getOrderList } from "@/orders/sentOrders";
import { ListPanel } from "@/ui/ListPanel";
import { PAGE_SIZES, pageSizeCookie } from "@/ui/pageSize";

import { TablePager } from "../TablePager";
import { OrderSearch } from "./OrderSearch";
import { OrdersTable } from "./OrdersTable";
import { ORDERS_TABLE_ID, ordersHref, ordersQueryFrom } from "./ordersQuery";

// Every order, through the same query the client's list uses: RLS gives the admin all of them.
// ?cliente= narrows to the clients whose trade or legal name contains it; ?pagina=, ?por-pagina= and ?orden= are the
// page, its size and the sorted column.
export async function OrdersPanel({
  searchParams,
}: {
  searchParams: PageProps<"/admin/pedidos">["searchParams"];
}) {
  const params = await searchParams;
  const saved = (await cookies()).get(pageSizeCookie(ORDERS_TABLE_ID))?.value;
  const query = ordersQueryFrom(params, saved);
  const list = await getOrderList({
    page: query.page,
    pageSize: query.pageSize,
    client: query.client,
    order: query.order,
  });
  const { client } = query;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-section text-navy">Pedidos</h1>
        <p className="text-muted">
          Todos los pedidos que enviaron los clientes, los más recientes
          primero.
        </p>
      </header>
      <ListPanel
        id="orders-title"
        title={client ? `Pedidos de “${client}”` : "Todos los pedidos"}
        count={String(list.total)}
        filters={<OrderSearch query={query} />}
        summary={pageSummary(
          query.page,
          query.pageSize,
          list.orders.length,
          list.total,
        )}
        pagination={
          list.total > PAGE_SIZES[0] && (
            <TablePager
              tableId={ORDERS_TABLE_ID}
              page={query.page}
              pages={list.pages}
              pageSize={query.pageSize}
              hrefFor={(page, pageSize) =>
                ordersHref({ ...query, page, pageSize })
              }
            />
          )
        }
      >
        <OrdersTable
          orders={list.orders}
          query={query}
          empty={
            client
              ? `No hay pedidos de clientes con “${client}” en el nombre.`
              : "Todavía no hay pedidos."
          }
        />
      </ListPanel>
    </div>
  );
}
