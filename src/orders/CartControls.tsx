"use client";

import { Send, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { useDisclosure } from "@/shell/useDisclosure";
import { Button } from "@/ui/Button";

import { sendOrder, type CartActionResult } from "./actions";

const FAILED =
  "No pudimos actualizar tu pedido. Probá de nuevo en unos minutos.";

// Runs a cart action in a transition and keeps its error, if any. The page reloads its data on success (revalidatePath).
// onDone runs once the action succeeded, with its result; onFailed when it did not. A change the screen already shows
// (an optimistic one) calls its setter inside `action`, before the first await: the shown value then holds until the
// transition settles and falls back to the saved one if the action failed. Next.js runs server actions one after
// another, in call order, so rapid changes reach the database in the order they were made. A failure notice stays
// until a later action succeeds: a tap right after a failure must not wipe a message the rollback still needs.
export function useCartAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const run = <Result extends CartActionResult>(
    action: () => Promise<Result>,
    onDone?: (result: Result) => void,
    onFailed?: () => void,
  ) => {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          setError(undefined);
          onDone?.(result);
        } else {
          setError(result.message);
          onFailed?.();
        }
      } catch {
        setError(FAILED);
        onFailed?.();
      }
    });
  };
  return { pending, error, run };
}

// Discreet, so it does not compete with the lines, and confirmed in place: emptying the order cannot be undone.
// Once confirmed the order empties at once and the saving runs behind.
export function ClearCartButton({ onClear }: { onClear: () => void }) {
  const { open, setOpen, root, button } = useDisclosure();
  const panelId = useId();
  const questionId = useId();

  return (
    <div ref={root} className="relative flex flex-col items-end">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md border-2 border-line px-3 text-small font-bold text-muted transition-colors hover:border-error hover:text-error focus-ring"
      >
        <Trash2 aria-hidden="true" className="size-4" />
        Vaciar
      </button>
      {open && (
        // Above the sticky order summary (z-20), below the sticky header (z-30).
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={questionId}
          className="absolute top-full right-0 z-25 mt-2 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-md border-2 bg-white p-4 shadow-hard-sm"
        >
          <p id={questionId} className="font-bold text-navy">
            ¿Vaciamos tu pedido?
            <span className="block text-small font-normal text-muted">
              Se quitan todos los productos.
            </span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              // The safe choice gets the focus, so a stray Enter does not empty the order.
              autoFocus
              onClick={() => {
                setOpen(false);
                button.current?.focus();
              }}
              className={`${confirmClasses} flex-1 border-navy bg-white text-navy hover:bg-surface`}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onClear}
              className={`${confirmClasses} flex-1 border-error bg-error text-white hover:brightness-110`}
            >
              Sí, vaciar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const confirmClasses =
  "min-h-11 rounded-md border-2 px-3 text-small font-bold transition-[background-color,filter] focus-ring";

// On success the client goes to the sent order. The navigation runs inside the transition, so pending stays on until
// the page changes and a second click cannot send the order twice. A refusal reloads the page: the cart may be stale
// (the admin can have required the minimum after it loaded), and the refusal's reason must show. The note is the
// client's "Aclaraciones", sent with the order.
export function SendOrderButton({
  disabled,
  note,
}: {
  disabled: boolean;
  note: string;
}) {
  const { pending, error, run } = useCartAction();
  const router = useRouter();
  return (
    <div className="mt-4 flex flex-col gap-2">
      <Button
        variant="primary"
        disabled={disabled || pending}
        onClick={() =>
          run(
            () => sendOrder(note),
            ({ href }) => router.push(href!),
            () => router.refresh(),
          )
        }
        className="w-full gap-2"
      >
        <Send aria-hidden="true" className="size-5" />
        {pending ? "Enviando…" : "Enviar pedido"}
      </Button>
      <p role="status" className="text-small text-error empty:hidden">
        {error}
      </p>
    </div>
  );
}
