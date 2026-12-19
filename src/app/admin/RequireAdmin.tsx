import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";

import { getViewer } from "@/auth/viewer";

// For a page that sits in a layout which already hosts the admin gate: that layout is not rendered again when moving
// between its pages, and Next renders a page alongside its layouts, not inside their checks. So each page confirms the
// admin itself, around its data: a guest or a client never runs the page's queries, which would fail or read for
// nothing. getViewer is memoized per request and already asked by the layouts, so the wait is short.
export async function RequireAdmin({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (viewer.kind === "guest") redirect("/admin");
  if (viewer.kind !== "admin") notFound();
  return children;
}
