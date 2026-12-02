import type { ReactNode } from "react";

import { SiteShell } from "@/shell/SiteShell";

// The store. /admin lives outside this group and brings its own shell.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
