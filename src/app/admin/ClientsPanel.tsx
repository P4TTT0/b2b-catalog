import { ResultToaster } from "@/ui/ResultToast";

import { getClientsPanel, type ListStatus } from "./adminClients";
import { ClientList } from "./ClientList";
import { PendingClients } from "./PendingClients";

// ?estado=bloqueados lists the blocked clients; anything else lists the approved ones.
export async function ClientsPanel({
  searchParams,
}: {
  searchParams: PageProps<"/admin">["searchParams"];
}) {
  const { estado } = await searchParams;
  const status: ListStatus = estado === "bloqueados" ? "blocked" : "approved";
  const panel = await getClientsPanel(status);

  return (
    <>
      <ResultToaster />
      <div className="flex flex-col gap-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-section text-navy">Clientes</h1>
          <p className="text-muted">
            Aprobá a los comercios nuevos y administrá los que ya tenés.
          </p>
        </header>
        <PendingClients clients={panel.pending} total={panel.pendingTotal} />
        <ClientList
          clients={panel.listed}
          status={status}
          counts={panel.counts}
        />
      </div>
    </>
  );
}
