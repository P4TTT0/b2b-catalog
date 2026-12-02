import { Suspense } from "react";

import { getViewer } from "@/auth/viewer";

import { SEND_OUTCOMES } from "@/orders/order";
import { OrderDocument } from "@/orders/OrderDocument";
import { orderForViewer } from "@/orders/orderForViewer";

type Props = PageProps<"/pedidos/[id]">;

// The confirmation after sending, the order the client opens from their copy of the email or from their orders, and
// the order the admin opens from the panel.
// Not async: the order is read inside the boundary, so the shell still prerenders and shows while it loads.
export default function SentOrderPage({ params, searchParams }: Props) {
  return (
    <main className="page-width flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
      <Suspense fallback={<p className="text-muted">Cargando el pedido…</p>}>
        <SentOrder params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SentOrder({ params, searchParams }: Props) {
  const { id } = await params;
  const order = await orderForViewer(id);
  const { envio } = await searchParams;
  const outcome = SEND_OUTCOMES.find((value) => value === envio);
  // The admin reads every order (RLS) and opens them from the panel's orders.
  const admin = (await getViewer()).kind === "admin";
  return <OrderDocument order={order} outcome={outcome} admin={admin} />;
}
