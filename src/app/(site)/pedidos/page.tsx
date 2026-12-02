import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getViewer } from "@/auth/viewer";
import { pageFrom } from "@/catalog/listingQuery";
import { getOrderList } from "@/orders/sentOrders";
import { OrderList } from "@/orders/OrderList";

export const metadata: Metadata = {
  title: "Mis pedidos",
  robots: { index: false },
};

type Props = PageProps<"/pedidos">;

// Not async: the session and the URL are read inside the boundary, so the shell still prerenders.
export default function MyOrdersPage({ searchParams }: Props) {
  return (
    <main className="page-width flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-section text-navy">Mis pedidos</h1>
        <p className="text-muted">
          Los pedidos que le enviaste a la distribuidora. Abrí uno para ver su
          detalle o descargar la nota.
        </p>
      </header>
      <Suspense fallback={<p className="text-muted">Cargando tus pedidos…</p>}>
        <MyOrders searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// RLS gives a client only their own orders. A guest logs in and comes back; the admin, who would get every order
// here, has them in the panel.
async function MyOrders({ searchParams }: Pick<Props, "searchParams">) {
  const viewer = await getViewer();
  if (viewer.kind === "guest") redirect("/ingresar?next=%2Fpedidos");
  if (viewer.kind === "admin") redirect("/admin/pedidos");

  const page = pageFrom((await searchParams).pagina);
  const list = await getOrderList({ page });
  return (
    <OrderList
      id="my-orders-title"
      title="Pedidos enviados"
      list={list}
      page={page}
      hrefFor={(to) => (to === 1 ? "/pedidos" : `/pedidos?pagina=${to}`)}
      empty="Todavía no hiciste pedidos."
    />
  );
}
