import type { CatalogResult } from "./actions";

export const NETWORK_FAILURE: CatalogResult = {
  ok: false,
  message: "No pudimos guardar. Revisá la conexión y probá de nuevo.",
};

// A server action that cannot reach the server throws instead of answering: the caller still needs a notice to show
// and an optimistic change to roll back.
export async function settle(
  task: () => Promise<CatalogResult>,
): Promise<CatalogResult> {
  try {
    return await task();
  } catch {
    return NETWORK_FAILURE;
  }
}
