"use client";

import { useEffect, useRef } from "react";

import { ResultToaster, showResult } from "@/ui/ResultToast";

// Confirms a send that reached the distributor, then drops ?envio= from the URL so a reload does not confirm it again.
// It brings its own toaster: the rest of the store shows no toasts, so its pages do not load Sonner.
export function SentToast({ copySent }: { copySent: boolean }) {
  // Strict mode runs the effect twice in development; one toast is enough.
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    showResult({
      ok: true,
      message: "Listo, le enviamos tu pedido a la distribuidora.",
      detail: copySent
        ? "Te mandamos una copia del pedido a tu email."
        : undefined,
    });
    window.history.replaceState(null, "", window.location.pathname);
  }, [copySent]);

  return <ResultToaster />;
}
