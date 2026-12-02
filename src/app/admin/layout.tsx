import { Suspense, type ReactNode } from "react";

import { AdminFrame } from "./AdminFrame";

// Not async: the session is read inside the boundary, so the shell still prerenders.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}
