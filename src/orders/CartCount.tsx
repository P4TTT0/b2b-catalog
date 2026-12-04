import type { Viewer } from "@/auth/viewer";

import { countBadge } from "@/ui/countBadge";

import { getCartCount } from "./cart";

// The badge on the header cart: how many products the approved client's cart holds. Nothing for anyone else or for an
// empty cart. A cart action revalidates the layout, so the number changes in the same round trip as the action.
export async function CartCount({ viewer }: { viewer: Promise<Viewer> }) {
  const current = await viewer;
  if (current.kind !== "user" || current.client?.status !== "approved") {
    return null;
  }
  const count = await getCartCount();
  if (count === 0) return null;

  return (
    <span className={`absolute -top-2 -right-2 ${countBadge}`}>
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">
        ({count === 1 ? "1 producto" : `${count} productos`})
      </span>
    </span>
  );
}
