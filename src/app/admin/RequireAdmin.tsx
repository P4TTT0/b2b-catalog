import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";

import { getViewer } from "@/auth/viewer";

// For a page under a layout that already hosts the admin gate: that layout is not rendered again between its pages,
// and Next renders a page alongside its layouts, not inside their checks. Wrapping the page's data means a guest or a
// client never runs its queries. getViewer is memoized per request, so the wait is short.
export async function RequireAdmin({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (viewer.kind === "guest") redirect("/admin");
  if (viewer.kind !== "admin") notFound();
  return children;
}
