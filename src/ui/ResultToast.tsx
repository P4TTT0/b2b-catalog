"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import {
  isValidElement,
  useEffect,
  useRef,
  type CSSProperties,
  type FocusEvent,
} from "react";
import { createPortal } from "react-dom";
import { toast, Toaster } from "sonner";

import { useToastHost } from "./toastHost";

// The outcome of something the user did. A warning is a done action with a problem next to it: neither plain success
// nor failure. detail is an optional second line.
export type Result = {
  ok: boolean;
  message: string;
  warning?: boolean;
  detail?: string;
};

const DISMISS_AFTER_MS = 5000;

// A floating toast, so it outlives the part of the page that triggered it.
export function showResult(result: Result) {
  toast.custom((id) => <ResultCard id={id} result={result} />, {
    duration: DISMISS_AFTER_MS,
  });
}

function ResultCard({ id, result }: { id: string | number; result: Result }) {
  const Icon = result.ok && !result.warning ? CircleCheck : CircleAlert;
  const tone = !result.ok
    ? "text-error"
    : result.warning
      ? "text-warning"
      : "text-success";

  return (
    <div className="flex w-full items-start gap-3 rounded-md border-2 bg-white p-4 shadow-hard-sm">
      <Icon aria-hidden="true" className={`mt-0.5 size-6 flex-none ${tone}`} />
      <p className="flex-1">
        <strong className="block text-navy">{result.message}</strong>
        {result.detail && (
          <span className="block text-ink">{result.detail}</span>
        )}
      </p>
      <button
        type="button"
        aria-label="Cerrar aviso"
        onClick={() => toast.dismiss(id)}
        className="-m-2 flex size-11 flex-none items-center justify-center rounded-md text-navy hover:bg-surface focus-visible:outline-2 focus-visible:outline-blue"
      >
        <X aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}

// Sonner pauses the dismissal on hover but not on keyboard focus (WCAG 2.2.1): while the focus is inside, the toasts
// are issued again without a time limit, and leaving restarts their full time.
function holdToasts(duration: number) {
  for (const shown of toast.getToasts()) {
    if ("jsx" in shown && isValidElement(shown.jsx)) {
      const jsx = shown.jsx;
      toast.custom(() => jsx, { id: shown.id, duration });
    }
  }
}

// The focus moved into the toasts from outside, or out of them.
const crossesEdge = (event: FocusEvent<HTMLElement>) =>
  !event.currentTarget.contains(event.relatedTarget);

// aboveActionBar lifts it over a page's fixed mobile action bar (below md), so the result never hides the buttons.
export function ResultToaster({
  aboveActionBar = false,
}: {
  aboveActionBar?: boolean;
}) {
  const bottom = "var(--toast-bottom)";
  const host = useToastHost();
  const drawnIn = useRef(host);
  // Moving to another place draws the list again, empty: the toasts still on are issued again.
  useEffect(() => {
    if (drawnIn.current === host) return;
    drawnIn.current = host;
    holdToasts(DISMISS_AFTER_MS);
  }, [host]);
  const toaster = (
    <div
      className="contents"
      onFocus={(event) => crossesEdge(event) && holdToasts(Infinity)}
      onBlur={(event) => crossesEdge(event) && holdToasts(DISMISS_AFTER_MS)}
    >
      <Toaster
        position="bottom-right"
        containerAriaLabel="Avisos"
        className={
          host
            ? // Over the drawer's footer buttons.
              "[--toast-bottom:7rem]"
            : aboveActionBar
              ? "[--toast-bottom:6rem] md:[--toast-bottom:1.5rem]"
              : "[--toast-bottom:1rem] sm:[--toast-bottom:1.5rem]"
        }
        style={{ "--width": "24rem" } as CSSProperties}
        offset={{ bottom, right: "1.5rem" }}
        mobileOffset={{ bottom, left: "1rem", right: "1rem" }}
      />
    </div>
  );
  return host ? createPortal(toaster, host) : toaster;
}
