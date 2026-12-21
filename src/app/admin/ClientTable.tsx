"use client";

import Link from "next/link";
import { useMemo } from "react";

import { DataTable, type Column } from "@/ui/DataTable";

import type { ListedClient } from "./adminClients";
import { BlockButton } from "./BlockButton";
import {
  CLIENTS_TABLE_ID,
  clientsHref,
  type ClientsOrder,
  type ClientsQuery,
} from "./clientsQuery";
import { MinimumSwitch } from "./MinimumSwitch";
import { TablePager } from "./TablePager";

export function ClientTable({
  clients,
  query,
}: {
  clients: ListedClient[];
  query: ClientsQuery;
}) {
  const blocked = query.status === "blocked";
  const columns = useMemo<Column<ListedClient>[]>(
    () => [
      {
        id: "storeName",
        header: "Cliente",
        sortable: true,
        cell: (client) => (
          <strong className="text-lg text-navy">{client.storeName}</strong>
        ),
      },
      {
        id: "city",
        header: "Ciudad",
        width: 200,
        sortable: true,
        cell: (client) => client.city,
      },
      {
        id: "minimum",
        header: "Monto mínimo requerido",
        width: 200,
        cell: (client) => (
          <MinimumSwitch
            clientId={client.id}
            clientName={client.storeName}
            required={client.minimumRequired}
            showLabel={false}
          />
        ),
      },
      {
        id: "actions",
        header: "Acciones",
        width: 260,
        align: "right",
        fixed: true,
        cell: (client) => (
          <div className="flex items-center justify-end gap-4">
            <Link
              href={`/admin/clientes/${client.id}`}
              className="flex min-h-11 items-center font-bold text-blue hover:text-navy focus-ring"
            >
              Ver datos
            </Link>
            <BlockButton clientId={client.id} blocked={blocked} />
          </div>
        ),
      },
    ],
    [blocked],
  );

  return (
    <DataTable
      id={CLIENTS_TABLE_ID}
      label="Tabla de clientes"
      columns={columns}
      rows={clients}
      rowId={(client) => client.id}
      className="max-h-[60vh]"
      sort={
        query.order && {
          id: query.order.column,
          descending: query.order.descending,
        }
      }
      sortHref={(id, next) =>
        clientsHref({
          ...query,
          order: next && {
            column: id as ClientsOrder["column"],
            descending: next.descending,
          },
          page: 1,
        })
      }
      empty={
        <p className="p-6 text-center text-muted">
          {blocked
            ? "No hay clientes bloqueados."
            : "Todavía no hay clientes aprobados."}
        </p>
      }
    />
  );
}

export function ClientPager({
  query,
  pages,
}: {
  query: ClientsQuery;
  pages: number;
}) {
  return (
    <TablePager
      tableId={CLIENTS_TABLE_ID}
      page={query.page}
      pages={pages}
      pageSize={query.pageSize}
      hrefFor={(page, pageSize) => clientsHref({ ...query, page, pageSize })}
    />
  );
}
