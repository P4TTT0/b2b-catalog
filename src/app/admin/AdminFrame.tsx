import type { ReactNode } from "react";

import { getViewer } from "@/auth/viewer";

import { getPendingCount } from "./adminClients";
import { AdminMobileBar } from "./AdminMobileBar";
import { AdminRail } from "./AdminRail";

// The admin shell: a rail down the full viewport height and the page beside it. Only an admin gets the rail; the login
// for everyone else is a bare page. This is cosmetic:
// every page and action still checks the admin on the server.
export async function AdminFrame({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return children;

  const pending = await getPendingCount();
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <AdminMobileBar pending={pending} />
      <AdminRail pending={pending} />
      <div className="flex min-w-0 flex-1 flex-col pb-12 lg:pl-19">
        {children}
      </div>
    </div>
  );
}
