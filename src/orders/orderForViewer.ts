import { notFound, redirect } from "next/navigation";

import { getViewer } from "@/auth/viewer";

import { getOrder } from "./order";

// RLS shows an order only to its client and to the admin: for anyone else it does not exist. A guest is most likely its
// client, opening the email's link logged out, so they log in and come back to the order's page.
export async function orderForViewer(id: string) {
  const order = await getOrder(id);
  if (order) return order;
  if ((await getViewer()).kind === "guest") {
    redirect(`/ingresar?next=${encodeURIComponent(`/pedidos/${id}`)}`);
  }
  notFound();
}
