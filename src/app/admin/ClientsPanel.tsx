import { cookies } from "next/headers";

import { pageSizeCookie } from "@/ui/pageSize";
import { ResultToaster } from "@/ui/ResultToast";

import { getClientsPanel } from "./adminClients";
import { ClientList } from "./ClientList";
import {
  CLIENTS_TABLE_ID,
  clientsPage,
  clientsQueryFrom,
} from "./clientsQuery";
import { PendingClients } from "./PendingClients";

// ?estado=bloqueados lists the blocked clients; anything else lists the approved ones. ?orden=, ?pagina= and
// ?por-pagina= are the sorted column and the page (see clientsQuery).
export async function ClientsPanel({
  searchParams,
}: {
  searchParams: PageProps<"/admin">["searchParams"];
}) {
  const saved = (await cookies()).get(pageSizeCookie(CLIENTS_TABLE_ID))?.value;
  const query = clientsQueryFrom(await searchParams, saved);
  const panel = await getClientsPanel(query.status);
  const page = clientsPage(panel.listed, query);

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
          page={page}
          query={{ ...query, page: page.page }}
          counts={panel.counts}
        />
      </div>
    </>
  );
}
