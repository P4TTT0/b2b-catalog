import { CircleCheck, MapPin } from "lucide-react";
import Link from "next/link";

import { formatCuit } from "@/clients/cuit";
import { ListPanel } from "@/ui/ListPanel";

import type { AdminClient } from "./adminClients";
import { BlockButton } from "./BlockButton";
import { ClientActionButton } from "./ClientActionButton";
import { relativeDay } from "@/ui/relativeDay";

export function PendingClients({
  clients,
  total,
}: {
  clients: AdminClient[];
  total: number;
}) {
  const now = new Date();

  return (
    <ListPanel
      id="pending-title"
      title="Para aprobar"
      aside={
        total > 0 && (
          <span className="rounded-full border-2 bg-white px-3 py-0.5 font-bold text-navy">
            {total} en espera
          </span>
        )
      }
      bodyClassName="p-4 sm:p-6"
    >
      {clients.length === 0 ? (
        <p className="flex items-center justify-center gap-2 py-6 text-center text-muted">
          <CircleCheck aria-hidden="true" className="size-5 flex-none" />
          No hay comercios esperando aprobación.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {clients.map((client) => (
            <li key={client.id} className="card-enter flex">
              <article className="flex w-full flex-col gap-4 rounded-md border-2 border-divider bg-white p-5">
                <div className="flex flex-col gap-1">
                  {/* Date and city share the small meta row, so the store name gets the full width. */}
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <p className="font-bold text-blue">
                      {relativeDay(client.createdAt, now)}
                    </p>
                    <p className="flex items-center gap-1 text-muted">
                      <MapPin aria-hidden="true" className="size-4 flex-none" />
                      {client.city}
                    </p>
                  </div>
                  <h3 className="text-2xl leading-tight font-bold text-navy">
                    {client.storeName}
                  </h3>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                  <dl className="tabular-nums">
                    <dt className="text-small font-bold tracking-wider text-muted uppercase">
                      CUIT
                    </dt>
                    <dd className="text-lg">{formatCuit(client.taxId)}</dd>
                  </dl>
                  <Link
                    href={`/admin/clientes/${client.id}`}
                    className="flex min-h-11 items-center font-bold text-blue hover:text-navy focus-ring"
                  >
                    Ver datos
                  </Link>
                </div>
                <div className="mt-auto flex gap-3">
                  <ClientActionButton
                    clientId={client.id}
                    action="approve"
                    variant="primary"
                    className="flex-1"
                  >
                    Aprobar
                  </ClientActionButton>
                  <BlockButton clientId={client.id} blocked={false} />
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </ListPanel>
  );
}
