import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { formatCuit } from "@/clients/cuit";
import { ResultToaster } from "@/ui/ResultToast";

import { getClientDetail, type ClientDetail } from "./adminClients";
import { BlockButton } from "./BlockButton";
import { ClientActionButton } from "./ClientActionButton";
import { formatDateTime } from "./formatDateTime";
import { MinimumSwitch } from "./MinimumSwitch";

const statusPill: Record<
  ClientDetail["status"],
  { label: string; className: string }
> = {
  pending: {
    label: "Pendiente",
    className: "bg-warning-bg text-warning",
  },
  approved: { label: "Aprobado", className: "bg-success-bg text-success" },
  blocked: { label: "Bloqueado", className: "bg-error-bg text-error" },
};

function Group({
  title,
  rows,
}: {
  title: string;
  rows: [label: string, value: ReactNode][];
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-5 text-small font-bold tracking-wider text-muted uppercase">
        {title}
      </h2>
      <dl className="overflow-hidden rounded-lg border-2 bg-white shadow-hard">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex min-h-13 flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-divider px-5 py-3 first:border-t-0"
          >
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium break-all">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export async function ClientDetailView({
  params,
}: {
  params: PageProps<"/admin/clientes/[id]">["params"];
}) {
  const { id } = await params;
  const client = await getClientDetail(id);
  if (!client) notFound();

  const pill = statusPill[client.status];
  const blocked = client.status === "blocked";

  return (
    <>
      <ResultToaster aboveActionBar />
      {/* Below the mobile admin bar (62px) or at the top from lg, where the rail is fixed and sits above (z-10). */}
      <div className="sticky top-15.5 z-5 -mx-4 -mt-6 border-b-2 bg-white px-4 sm:-mx-8 sm:px-8 lg:top-0 lg:-mx-14 lg:-mt-10 lg:px-14">
        <Link
          href="/admin"
          className="flex min-h-11 w-fit items-center gap-1 font-bold text-blue hover:text-navy"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          Clientes
        </Link>
      </div>

      <div className="mx-auto mt-6 flex max-w-250 flex-col gap-7 pb-24 tabular-nums md:pb-0">
        <header className="flex items-center gap-3 md:gap-5">
          <h1 className="min-w-0 flex-1 text-section text-balance text-navy md:flex-none">
            {client.storeName}
          </h1>
          <span
            className={`flex-none rounded-full border-2 border-current px-3 py-0.5 text-small font-bold ${pill.className}`}
          >
            {pill.label}
          </span>

          {/* One set of actions: a bottom bar on mobile, the right side of this row from md. */}
          <div
            aria-label="Acciones"
            role="group"
            className="fixed inset-x-0 bottom-0 z-5 flex items-center gap-3 border-t-2 bg-white p-3 md:static md:z-auto md:ml-auto md:border-t-0 md:bg-transparent md:p-0"
          >
            <BlockButton
              clientId={client.id}
              blocked={blocked}
              className="flex-1 md:flex-none"
            />
            {client.status === "pending" && (
              <ClientActionButton
                clientId={client.id}
                action="approve"
                variant="primary"
                className="order-last flex-1 md:flex-none md:px-8"
              >
                Aprobar
              </ClientActionButton>
            )}
          </div>
        </header>

        <div className="grid gap-7 md:grid-cols-2 md:items-start">
          <Group
            title="Comercio"
            rows={[
              ["Razón social", client.businessName],
              ["Nombre del comercio", client.storeName],
              ["CUIT", formatCuit(client.taxId)],
            ]}
          />
          <Group
            title="Contacto"
            rows={[
              ["Nombre", client.contactName],
              ["Teléfono", client.phone],
              ["Email", client.email],
            ]}
          />
          <Group
            title="Dirección"
            rows={[
              ["Calle y número", client.address],
              ["Ciudad", client.city],
              ["Código postal", client.postalCode],
            ]}
          />
          <Group
            title="Cuenta"
            rows={[
              ["Alta", formatDateTime(client.createdAt)],
              [
                "Aprobación",
                client.approvedAt
                  ? formatDateTime(client.approvedAt)
                  : "Pendiente",
              ],
              ["Última actualización", formatDateTime(client.updatedAt)],
            ]}
          />
          <Group
            title="Pedidos"
            rows={[
              [
                "Monto mínimo",
                <MinimumSwitch
                  key="minimum"
                  clientId={client.id}
                  clientName={client.storeName}
                  required={client.minimumRequired}
                />,
              ],
            ]}
          />
        </div>
      </div>
    </>
  );
}
