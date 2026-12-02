import { noteFileName } from "@/orders/order";
import { orderForViewer } from "@/orders/orderForViewer";
import { renderOrderNote } from "@/orders/OrderNote";
import { getSiteSettings } from "@/settings/siteSettings";

// The order note as a PDF, for whoever can open the order's page: the client prints it from there, the admin too.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/pedidos/[id]/nota.pdf">,
) {
  const { id } = await params;
  const order = await orderForViewer(id);
  const { email, phone } = await getSiteSettings();
  const note = await renderOrderNote(order, { email, phone });
  return new Response(new Uint8Array(note), {
    headers: {
      "Content-Type": "application/pdf",
      // It carries the client's data: no shared cache keeps it.
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename="${noteFileName(order.sentAt)}"`,
    },
  });
}
