import { notFound, redirect } from "next/navigation";

import { getViewer } from "@/auth/viewer";

// For a page that sits in a layout which already hosts the admin gate: that layout is not rendered again when moving
// between its pages, so each page confirms the admin itself. It renders next to the page's data, not around it, so the
// session lookup does not delay the queries; RLS keeps the data safe in the meantime.
export async function RequireAdmin() {
  const viewer = await getViewer();
  if (viewer.kind === "guest") redirect("/admin");
  if (viewer.kind !== "admin") notFound();
  return null;
}
