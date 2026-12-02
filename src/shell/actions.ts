"use server";

import { redirect } from "next/navigation";

import { createSessionClient } from "@/auth/sessionClient";

export async function logOut() {
  const supabase = await createSessionClient();
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  } catch (error) {
    const { code, status } = error as { code?: string; status?: number };
    console.error("Logout failed", { code, status });
    // Whatever went wrong, this browser must not stay logged in: the local scope only clears its cookies.
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  }
  redirect("/");
}
