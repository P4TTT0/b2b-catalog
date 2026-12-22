import Link from "next/link";

import { pageSummary } from "@/catalog/Pagination";
import { ListPanel } from "@/ui/ListPanel";
import { PAGE_SIZES } from "@/ui/pageSize";

import type { ListedClient, ListStatus } from "./adminClients";
import { ClientPager, ClientTable } from "./ClientTable";
import { clientsHref, type ClientsQuery } from "./clientsQuery";

const filters: { status: ListStatus; label: string }[] = [
  { status: "approved", label: "Aprobados" },
  { status: "blocked", label: "Bloqueados" },
];

// `page` is the slice of the list the query asks for, already sorted.
export function ClientList({
  page,
  query,
  counts,
}: {
  page: { rows: ListedClient[]; total: number; pages: number };
  query: ClientsQuery;
  counts: Record<ListStatus, number>;
}) {
  const status = query.status;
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
              href={clientsHref({ ...query, status: filter.status, page: 1 })}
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
      summary={pageSummary(
        query.page,
        query.pageSize,
        page.rows.length,
        page.total,
      )}
      pagination={
        page.total > PAGE_SIZES[0] && (
          <ClientPager query={query} pages={page.pages} />
        )
      }
    >
      <ClientTable clients={page.rows} query={query} />
    </ListPanel>
  );
}
