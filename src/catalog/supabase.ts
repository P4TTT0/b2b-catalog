import { createClient } from "@supabase/supabase-js";

import { createSessionClient } from "@/auth/sessionClient";
import { canSeePrices, getViewer } from "@/auth/viewer";

// Created lazily: at import time (the build) the env vars may not exist.
let supabase: ReturnType<typeof createClient> | undefined;

// Anonymous client, server only: RLS decides what each query returns.
export function getClient() {
  supabase ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  return supabase;
}

// Reads that include prices: the session client for an approved client or an admin, so RLS opens product_prices to them.
// Everyone else reads as anon and never gets a price.
export async function getCatalogClient() {
  return canSeePrices(await getViewer())
    ? await createSessionClient()
    : getClient();
}
