import { io } from "next/cache";
import { cache } from "react";

import { createSessionClient } from "./sessionClient";

type ClientStatus = "pending" | "approved" | "blocked";

// A signed-in user without a client row is an admin or, if is_admin() says no, a sign-up never confirmed (client: null).
export type Viewer =
  | { kind: "guest" }
  | { kind: "admin" }
  | {
      kind: "user";
      client: {
        status: ClientStatus;
        businessName: string;
        // The admin requires the site's minimum order from this client.
        minimumRequired: boolean;
      } | null;
    };

// Memoized per request: the header, the strip and the catalog share one lookup.
// A failure reads as a guest: the site keeps working, without prices.
// io() keeps the lookup out of prerendering, like getCategories.
export const getViewer = cache(async (): Promise<Viewer> => {
  await io();
  try {
    const supabase = await createSessionClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (!auth.user) {
      // No session is the normal guest case; anything else is worth a log (code and status only).
      if (authError && authError.name !== "AuthSessionMissingError") {
        console.error("Could not read the user", {
          code: authError.code,
          status: authError.status,
        });
      }
      return { kind: "guest" };
    }

    const { data, error } = await supabase
      .from("clients")
      .select("status, business_name, minimum_required")
      .eq("id", auth.user.id)
      .maybeSingle<{
        status: ClientStatus;
        business_name: string;
        minimum_required: boolean;
      }>();
    if (error) throw error;
    if (!data) {
      // Only asked when there is no client row: a client is never an admin, so they cost no extra query.
      const { data: admin, error: adminError } = await supabase.rpc("is_admin");
      if (adminError) throw adminError;
      if (admin === true) return { kind: "admin" };
    }
    return {
      kind: "user",
      client: data && {
        status: data.status,
        businessName: data.business_name,
        minimumRequired: data.minimum_required,
      },
    };
  } catch (error) {
    console.error("Could not load the session", error);
    return { kind: "guest" };
  }
});

export function canSeePrices(viewer: Viewer) {
  return (
    viewer.kind === "admin" ||
    (viewer.kind === "user" && viewer.client?.status === "approved")
  );
}
