"use client";

import { useCallback } from "react";

import { showResult } from "@/ui/ResultToast";

import type { CatalogResult } from "./actions";
import { settle } from "./settle";

// Shows only what needs the admin's attention: a failure, or a saved change with a warning. Toasts stack, so when one
// change fails and the ones that depended on it fail too, the first failure, which says what went wrong, stays visible.
export function useReport() {
  return useCallback((result: CatalogResult) => {
    if (result.ok && !result.warning) return;
    showResult(result);
  }, []);
}

// Runs a change in the background: the screen already shows it, so a saved change says nothing and only a problem (a
// failure, or a saved change with a warning) takes the admin's attention. `describe` words a failure the admin may
// not be looking at, such as a product left behind by "Guardar y seguir". A navigation that starts while the save runs
// does not lose what the save revalidated: the router refreshes once its queue is idle.
export function useSave() {
  const report = useReport();

  return useCallback(
    async (
      task: () => Promise<CatalogResult>,
      describe: (failure: CatalogResult) => CatalogResult = (failure) =>
        failure,
    ) => {
      const result = await settle(task);
      report(result.ok ? result : describe(result));
      return result;
    },
    [report],
  );
}
