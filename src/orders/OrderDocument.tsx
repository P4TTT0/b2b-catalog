import { ArrowLeft, Printer, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { IVA_RATE_PERCENT, formatPrice } from "@/catalog/price";
import { formatCuit } from "@/clients/cuit";
import { buttonClasses } from "@/ui/Button";

import {
  formatSentDate,
  formatSentTime,
  plural,
  type Order,
  type SendOutcome,
} from "./order";
import { SentToast } from "./SentToast";
import { cartTotals } from "./totals";

// A sent order on screen. For the client who sent it: no client data, they know it. For the admin, who opens it from
// the panel's orders: who sent it, and the way back to them. The paper version is the order note, a PDF the button
// opens, which carries the client data for the distributor.
export function OrderDocument({
  order,
  outcome,
  admin = false,
}: {
  order: Order;
  outcome?: SendOutcome;
  admin?: boolean;
}) {
  const { lines } = order;
  const totals = cartTotals(lines);
  const units = lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <>
      {/* The client's goes to the home page, not back in history: that would land on the cart, now empty. */}
      <Link
        href={admin ? "/admin/pedidos" : "/"}
        className="-mb-2 flex min-h-11 items-center gap-2 self-start font-bold text-navy transition-colors hover:text-blue focus-visible:outline-2 focus-visible:outline-blue lg:-mb-4"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        {admin ? "Volver a los pedidos" : "Volver al inicio"}
      </Link>
      {(outcome === "ok" || outcome === "sin-copia") && (
        <SentToast copySent={outcome === "ok"} />
      )}
      {/* A failed email stays on the page, not in a toast: the client has to act on it. */}
      {outcome === "sin-email" && (
        <p
          role="status"
          className="flex items-start gap-3 rounded-md bg-warning-bg px-4 py-3"
        >
          <TriangleAlert
            aria-hidden="true"
            className="size-6 flex-none text-warning"
          />
          <span>
            <strong>
              Guardamos tu pedido, pero no pudimos avisarle a la distribuidora.
            </strong>{" "}
            Imprimilo o comunicate con ella para confirmarlo.
          </span>
        </p>
      )}

      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-md border border-divider bg-white p-5">
        <div className="flex flex-[1_1_16rem] flex-col gap-1">
          <h1 className="text-section text-navy">
            {admin ? `Pedido de ${order.client.storeName}` : "Tu pedido"}
          </h1>
          <p className="text-muted">
            {formatSentDate(order.sentAt)}, {formatSentTime(order.sentAt)} ·{" "}
            {plural(lines.length, "producto", "productos")} ·{" "}
            {plural(units, "unidad", "unidades")}
          </p>
        </div>
        <div className="flex flex-[1_1_18rem] flex-wrap items-center justify-end gap-x-6 gap-y-4">
          <dl className="flex flex-col items-end tabular-nums">
            <dt className="text-small text-muted">Total con IVA</dt>
            <dd className="text-2xl font-bold text-navy">
              {formatPrice(totals.total)}
            </dd>
            <dd className="text-small text-muted">
              {formatPrice(totals.net)} + IVA {IVA_RATE_PERCENT}%{" "}
              {formatPrice(totals.iva)}
            </dd>
          </dl>
          {/* A plain link, not next/link: it opens a file, in a new tab. */}
          <a
            href={`/pedidos/${order.id}/nota.pdf`}
            target="_blank"
            rel="noopener"
            className={`${buttonClasses("solid")} max-w-65 flex-[1_1_12.5rem] gap-2`}
          >
            <Printer aria-hidden="true" className="size-5" />
            {admin ? "Imprimí la nota" : "Imprimí tu nota"}
          </a>
        </div>
      </header>

      {admin && <ClientData client={order.client} />}

      <section
        aria-label="Productos"
        className="overflow-hidden rounded-md border border-divider bg-white"
      >
        <h2 className="border-b border-divider bg-surface px-5 py-3 text-small font-bold tracking-wide text-navy uppercase">
          Productos
        </h2>
        {/* One row per line: name on the left, numbers on the right; on a phone the numbers wrap under the name. */}
        <ul>
          {lines.map((line) => (
            <li
              key={`${line.code} ${line.variant ?? ""}`}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-dimmed px-5 py-3 first:border-t-0"
            >
              <span className="flex min-w-0 flex-[1_1_17.5rem] items-baseline gap-3">
                <span className="w-16 flex-none text-small font-bold break-words text-muted">
                  {line.code}
                </span>
                <span className="min-w-0">
                  {line.name}
                  {line.variant && (
                    <span className="text-muted"> · {line.variant}</span>
                  )}
                </span>
              </span>
              <span className="ml-auto flex items-baseline gap-4 tabular-nums">
                <span className="whitespace-nowrap text-muted">
                  {line.quantity} × {formatPrice(line.unitPrice)}
                </span>
                <span className="min-w-26 text-right font-bold whitespace-nowrap">
                  {formatPrice(line.quantity * line.unitPrice)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {order.note && (
        <section
          aria-label="Aclaraciones"
          className="overflow-hidden rounded-md border border-divider bg-white"
        >
          <h2 className="border-b border-divider bg-surface px-5 py-3 text-small font-bold tracking-wide text-navy uppercase">
            Aclaraciones
          </h2>
          <p className="px-5 py-4 break-words whitespace-pre-line">
            {order.note}
          </p>
        </section>
      )}
    </>
  );
}

// Who sent the order, as the order email lists it, for the admin.
function ClientData({ client }: { client: Order["client"] }) {
  const rows: [string, string][] = [
    ["Comercio", client.storeName],
    ["Razón social", client.businessName],
    ["CUIT", formatCuit(client.taxId)],
    ["Contacto", client.contactName],
    ["Teléfono", client.phone],
    ["Dirección", `${client.address}, ${client.city} (${client.postalCode})`],
  ];
  return (
    <section
      aria-label="Cliente"
      className="overflow-hidden rounded-md border border-divider bg-white"
    >
      <h2 className="border-b border-divider bg-surface px-5 py-3 text-small font-bold tracking-wide text-navy uppercase">
        Cliente
      </h2>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col">
            <dt className="text-small text-muted">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
