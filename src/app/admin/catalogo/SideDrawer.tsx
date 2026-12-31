"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { HintContainerContext } from "@/ui/ActionHint";
import { Button } from "@/ui/Button";
import { setToastHost } from "@/ui/toastHost";

// A panel that slides in from the right over a dimmed page, full screen on a phone. A native modal dialog: the page
// behind turns inert, focus stays inside and Escape closes it. Every way of closing it (the button, Escape, a click
// on the backdrop) ends in the dialog's close event, which takes the URL back to closeHref.
const drawerClasses =
  "fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none translate-x-full overflow-hidden border-0 border-l-2 bg-cream p-0 text-ink shadow-panel transition-[translate,display,overlay] transition-discrete duration-300 ease-out backdrop:bg-navy/55 backdrop:opacity-0 backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-300 open:translate-x-0 open:backdrop:opacity-100 starting:open:translate-x-full starting:open:backdrop:opacity-0 motion-reduce:transition-none motion-reduce:backdrop:transition-none sm:w-130";

export function SideDrawer({
  meta,
  title,
  closeHref,
  actions,
  unsaved = false,
  children,
}: {
  meta?: string;
  title: string;
  closeHref: string;
  // Square buttons that sit before the close button.
  actions?: ReactNode;
  // There are changes to lose: the close button, Escape and a click on the backdrop ask first.
  unsaved?: boolean;
  children?: ReactNode;
}) {
  const router = useRouter();
  const titleId = useId();
  // State, not a ref: the hints inside draw themselves in the dialog, which they only know after it mounts.
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    setToastHost(dialog);
    return () => setToastHost(null);
  }, [dialog]);

  const [asking, setAsking] = useState(false);
  const discarding = useRef(false);
  const close = () => (unsaved ? setAsking(true) : dialog?.close());

  return (
    // A click on the backdrop lands on the dialog itself, never on its content, which fills it.
    <dialog
      ref={setDialog}
      aria-labelledby={titleId}
      // React also hands these two events over from the dialogs inside.
      onCancel={(event) => {
        if (event.target !== event.currentTarget || !unsaved) return;
        event.preventDefault();
        setAsking(true);
      }}
      onClose={(event) => {
        if (event.target !== event.currentTarget) return;
        // The browser lets a second Escape through without asking.
        if (unsaved && !discarding.current) {
          event.currentTarget.showModal();
          setAsking(true);
          return;
        }
        router.replace(closeHref, { scroll: false });
      }}
      onClick={(event) => event.target === event.currentTarget && close()}
      className={drawerClasses}
    >
      <HintContainerContext value={dialog}>
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-4 border-b-2 border-divider px-6 pt-5 pb-4">
            <div className="min-w-0">
              {meta && <p className="text-small text-muted">{meta}</p>}
              <h2
                id={titleId}
                className="mt-0.5 text-xl font-bold break-words text-navy"
              >
                {title}
              </h2>
            </div>
            <div className="-mt-1 -mr-2 flex flex-none items-center gap-1">
              {actions}
              <button
                type="button"
                onClick={close}
                aria-label="Cerrar"
                className="flex size-11 flex-none items-center justify-center rounded-md text-navy transition-colors hover:bg-surface focus-ring"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
          </header>
          {children}
        </div>
        {asking && (
          <DiscardDialog
            onKeep={() => setAsking(false)}
            onDiscard={() => {
              discarding.current = true;
              dialog?.close();
            }}
          />
        )}
      </HintContainerContext>
    </dialog>
  );
}

function DiscardDialog({
  onKeep,
  onDiscard,
}: {
  onKeep: () => void;
  onDiscard: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const textId = useId();
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={textId}
      // Escape keeps editing: the way out that loses nothing.
      onClose={onKeep}
      className="m-auto w-[min(calc(100vw-2rem),26rem)] rounded-lg border-2 bg-white p-6 text-ink shadow-hard backdrop:bg-navy/55"
    >
      <h3 id={titleId} className="text-xl font-bold text-navy">
        Tenés cambios sin guardar
      </h3>
      <p id={textId} className="mt-2">
        Si cerrás el panel ahora, se pierden.
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onDiscard}>
          Descartar cambios
        </Button>
        {/* Closed and not only unmounted, so the focus goes back to where it was. */}
        <Button autoFocus onClick={() => dialog.current?.close()}>
          Seguir editando
        </Button>
      </div>
    </dialog>
  );
}
