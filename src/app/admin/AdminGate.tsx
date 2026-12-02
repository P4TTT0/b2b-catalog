import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { getViewer } from "@/auth/viewer";

import { ActionHintProvider } from "@/ui/ActionHint";
import { AdminLogInForm } from "./AdminLogInForm";
import { AdminMain } from "./AdminMain";

// getViewer asks is_admin() only for a user with no clients row; RLS still guards the data. Every admin page and
// action must check it too: this one is the entry point, so it also hosts the login. Pages render as its children.
export async function AdminGate({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (viewer.kind === "guest") {
    return (
      <main className="page-width grid min-h-dvh place-items-center py-10">
        <AdminLogInForm />
      </main>
    );
  }
  if (viewer.kind !== "admin") notFound();

  return (
    <ActionHintProvider>
      <AdminMain>{children}</AdminMain>
    </ActionHintProvider>
  );
}
