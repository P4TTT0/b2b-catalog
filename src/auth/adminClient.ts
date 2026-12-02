import { createClient } from "@supabase/supabase-js";

// The secret key bypasses RLS: import this only from server actions and route handlers, never from client components.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
