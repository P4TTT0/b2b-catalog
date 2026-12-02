"use client";

import { Check } from "lucide-react";
import {
  useEffect,
  useState,
  useTransition,
  type MouseEvent,
  type ReactNode,
} from "react";

import { Button } from "@/ui/Button";

import { addToCart, type CartActionResult, type CartAddition } from "./actions";
import { useCartFlight } from "./useCartFlight";

const FAILED = "No pudimos agregarlo. Probá de nuevo en unos minutos.";
// How long the button stays green after an add, before it is ready for the next one.
const ADDED_MS = 2000;

// Overrides any button variant while the add is confirmed.
const addedButtonClasses =
  "border-success! bg-success! text-white! hover:border-success! hover:bg-success!";

// Adding to the cart, apart from where its button sits: the product page stacks it, the card puts it beside the
// quantity. The envelope opens on the tap and flies only once the cart has the product, so a failed add never looks like
// it went in; then the button turns green for ADDED_MS. The button never waits for the server: each tap is an add, and
// Next.js runs them in order.
export function useAddToCart(
  code: string,
  lines: CartAddition[],
  { onStart, onAdded }: { onStart?: () => void; onAdded?: () => void } = {},
) {
  const [, startTransition] = useTransition();
  const [result, setResult] = useState<CartActionResult | null>(null);
  const [added, setAdded] = useState(false);
  const { start, land, flight } = useCartFlight();

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), ADDED_MS);
    return () => clearTimeout(timer);
  }, [added]);

  function add(event: MouseEvent<HTMLButtonElement>) {
    setResult(null);
    setAdded(false);
    start(event.currentTarget);
    startTransition(async () => {
      // Before the first await, so an optimistic change made here holds until the add settles.
      onStart?.();
      try {
        const outcome = await addToCart(code, lines);
        setResult(outcome);
        setAdded(outcome.ok);
        if (outcome.ok) onAdded?.();
        void land(outcome.ok);
      } catch {
        // The request itself failed (network): the action never returned a result.
        setResult({ ok: false, message: FAILED });
        void land(false);
      }
    });
  }

  return { add, added, result, flight };
}

// The button's text: its own label, and a check with "Agregado" once the product is in.
function AddLabel({
  added,
  children,
}: {
  added: boolean;
  children: ReactNode;
}) {
  if (added) {
    return (
      <>
        <Check aria-hidden="true" className="size-5 flex-none" />
        Agregado
      </>
    );
  }
  return children;
}

// A failure shows below the button, in red; a success only turns the button green, so screen readers hear it here.
// The live region always exists so it announces what appears in it; while it shows nothing it takes no room.
export function AddedNotice({ result }: { result: CartActionResult | null }) {
  const failed = result !== null && !result.ok;
  return (
    <p role="status" className={failed ? "text-small text-error" : "sr-only"}>
      {result && (result.ok ? "Agregado al carrito." : result.message)}
    </p>
  );
}

export function AddToCartButton({
  code,
  lines,
  disabled = false,
  onAdded,
  children,
}: {
  code: string;
  lines: CartAddition[];
  disabled?: boolean;
  onAdded?: () => void;
  children: ReactNode;
}) {
  const { add, added, result, flight } = useAddToCart(code, lines, {
    onAdded,
  });

  return (
    <div className="flex flex-col gap-2">
      <Button
        disabled={disabled}
        onClick={add}
        className={`gap-2 ${added ? addedButtonClasses : ""}`}
      >
        <AddLabel added={added}>{children}</AddLabel>
      </Button>
      {flight}
      <AddedNotice result={result} />
    </div>
  );
}
