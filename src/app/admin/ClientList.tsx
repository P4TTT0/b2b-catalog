import Link from "next/link";

import { ListPanel } from "@/ui/ListPanel";

import type { ListedClient, ListStatus } from "./adminClients";
import { BlockButton } from "./BlockButton";
import { MinimumSwitch } from "./MinimumSwitch";

const filters: { status: ListStatus; label: string; href: string }[] = [
  { status: "approved", label: "Aprobados", href: "/admin" },
  { status: "blocked", label: "Bloqueados", href: "/admin?estado=bloqueados" },
];

export function ClientList({
  clients,
  status,
  counts,
}: {
  clients: ListedClient[];
  status: ListStatus;
  counts: Record<ListStatus, number>;
}) {
  return (
    <ListPanel
      id="clients-title"
      title="Clientes"
      aside={
        <nav
          aria-label="Filtrar por estado"
          className="flex gap-1 rounded-full border-2 bg-white p-1"
        >
          {filters.map((filter) => (
            <Link
              key={filter.status}
              href={filter.href}
              scroll={false}
              aria-current={filter.status === status ? "true" : undefined}
              className={`inline-flex min-h-9 items-center gap-2 rounded-full px-4 font-bold whitespace-nowrap focus-ring ${
                filter.status === status
                  ? "bg-navy text-white"
                  : "text-navy hover:bg-surface"
              }`}
            >
              {filter.label}{" "}
              <span
                className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-small ${
                  filter.status === status
                    ? "bg-white text-navy"
                    : "bg-navy/10 text-navy"
                }`}
              >
                {counts[filter.status]}
              </span>
            </Link>
          ))}
        </nav>
      }
      bodyClassName="max-h-[60vh] overflow-y-auto"
    >
      {clients.length === 0 ? (
        <p className="p-6 text-center text-muted">
          {status === "approved"
            ? "Todavía no hay clientes aprobados."
            : "No hay clientes bloqueados."}
        </p>
      ) : (
        <ul>
          {clients.map((client) => (
            <li
              key={client.id}
              className="flex flex-wrap items-center gap-4 border-b border-divider px-4 py-4 last:border-b-0 hover:bg-surface sm:px-6"
            >
              <div className="flex min-w-48 flex-1 flex-col">
                <strong className="text-lg text-navy">
                  {client.storeName}
                </strong>
                <span className="text-muted">{client.city}</span>
              </div>
              <MinimumSwitch
                clientId={client.id}
                clientName={client.storeName}
                required={client.minimumRequired}
              />
              <Link
                href={`/admin/clientes/${client.id}`}
                className="flex min-h-11 items-center font-bold text-blue hover:text-navy focus-ring"
              >
                Ver datos
              </Link>
              <BlockButton
                clientId={client.id}
                blocked={status === "blocked"}
              />
            </li>
          ))}
        </ul>
      )}
    </ListPanel>
  );
}
