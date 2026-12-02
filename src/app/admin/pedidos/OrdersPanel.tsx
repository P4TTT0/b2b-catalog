import { pageFrom } from "@/catalog/listingQuery";
import { clientSearch } from "@/orders/clientSearch";
import { OrderList } from "@/orders/OrderList";
import { getOrderList } from "@/orders/sentOrders";

import { OrderSearch } from "./OrderSearch";

// Every order, through the same list the client sees for their own: RLS gives the admin all of them.
// ?cliente= narrows to the clients whose trade or legal name contains it; ?pagina= is the page.
export async function OrdersPanel({
  searchParams,
}: {
  searchParams: PageProps<"/admin/pedidos">["searchParams"];
}) {
  const { cliente, pagina } = await searchParams;
  const client = typeof cliente === "string" ? clientSearch(cliente) : "";
  const page = pageFrom(pagina);
  const list = await getOrderList({ page, client });

  const hrefFor = (to: number) => {
    const params = new URLSearchParams();
    if (client) params.set("cliente", client);
    if (to > 1) params.set("pagina", String(to));
    const query = params.toString();
    return query ? `/admin/pedidos?${query}` : "/admin/pedidos";
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-section text-navy">Pedidos</h1>
        <p className="text-muted">
          Todos los pedidos que enviaron los clientes, los más recientes
          primero.
        </p>
      </header>
      <OrderList
        id="orders-title"
        title={client ? `Pedidos de “${client}”` : "Todos los pedidos"}
        list={list}
        page={page}
        hrefFor={hrefFor}
        withClient
        filters={<OrderSearch value={client} />}
        empty={
          client
            ? `No hay pedidos de clientes con “${client}” en el nombre.`
            : "Todavía no hay pedidos."
        }
      />
    </div>
  );
}
