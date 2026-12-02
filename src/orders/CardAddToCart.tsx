"use client";

import { Check, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import {
  Suspense,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
} from "react";

import { QuantitySelect, quantityOptions } from "@/catalog/QuantitySelect";
import { Button } from "@/ui/Button";

import { removeLine, setLineQuantity } from "./actions";
import { AddedNotice, useAddToCart } from "./AddToCartButton";
import { useCartAction } from "./CartControls";
import { useCartLine } from "./CartSnapshot";

function AddButton({
  name,
  onClick,
  buttonRef,
}: {
  name: string;
  buttonRef?: Ref<HTMLButtonElement>;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}) {
  return (
    <Button
      ref={buttonRef}
      variant="solid"
      disabled={!onClick}
      onClick={onClick}
      className="min-h-11! w-full gap-2 px-3!"
    >
      <ShoppingCart aria-hidden="true" className="size-5 flex-none" />
      Agregá <span className="sr-only">al carrito: {name}</span>
    </Button>
  );
}

function CounterButton({
  label,
  disabled = false,
  onClick,
  buttonRef,
  children,
}: {
  label: string;
  buttonRef?: Ref<HTMLButtonElement>;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-full w-11 flex-none items-center justify-center transition-colors not-disabled:hover:bg-success/15 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-success"
    >
      {children}
    </button>
  );
}

// A product card's action. A product not in the cart offers "Agregá", which adds its minimum; once in, the same spot
// becomes the cart's counter, outlined in green so it reads as "in the order", which shows the quantity the cart holds.
// At the minimum, "−" removes the line.
// z-10 keeps it above the card's stretched link. The envelope flies on the first add only, not on every change.
export function CardAddToCart({
  code,
  name,
  minQuantity,
  step,
}: {
  code: string;
  name: string;
  minQuantity: number;
  step: number;
}) {
  return (
    <div className="relative z-10">
      <Suspense fallback={<AddButton name={name} />}>
        <CardCart
          code={code}
          name={name}
          minQuantity={minQuantity}
          step={step}
        />
      </Suspense>
    </div>
  );
}

function CardCart({
  code,
  name,
  minQuantity,
  step,
}: {
  code: string;
  name: string;
  minQuantity: number;
  step: number;
}) {
  const cartLine = useCartLine(code);
  // "Quitar del pedido" turns the counter back into "Agregá" at once; a failure brings the counter back.
  const [removed, markRemoved] = useOptimistic(false);
  const line = removed ? undefined : cartLine;
  // "Agregá" turns into the counter at once, so a second tap cannot add the product twice before the cart answers.
  // Until the line arrives the counter shows the minimum and its taps have nothing to change yet.
  const [adding, markAdding] = useOptimistic(false);
  const counting = Boolean(line) || adding;
  // The button the user pressed unmounts when "Agregá" turns into the counter and back, so the focus moves to its
  // successor. Only for a change made from this card; the successor may mount before or after the action reports back.
  const wanted = useRef<"plus" | "add" | null>(null);
  const plus = useRef<HTMLButtonElement | null>(null);
  const addButton = useRef<HTMLButtonElement | null>(null);
  function focusWhenReady(target: "plus" | "add") {
    const element = target === "plus" ? plus.current : addButton.current;
    if (element) element.focus();
    else wanted.current = target;
  }
  function claim(target: "plus" | "add", element: HTMLButtonElement | null) {
    if (target === "plus") plus.current = element;
    else addButton.current = element;
    if (element && wanted.current === target) {
      wanted.current = null;
      element.focus();
    }
  }

  const { add, result, flight } = useAddToCart(
    code,
    [{ variant: null, quantity: minQuantity }],
    {
      onStart: () => {
        focusWhenReady("plus");
        markAdding(true);
      },
    },
  );
  const change = useCartAction();
  const quantity = useQuantityDraft(cartLine, change.run);
  const shown = line ? quantity.shown : minQuantity;

  return (
    <div className="flex flex-col gap-2">
      {counting ? (
        <div
          role="group"
          aria-label={`Cantidad de ${name} en tu pedido`}
          className="flex h-11 items-center overflow-hidden rounded-md border-2 border-success bg-success-bg text-success shadow-[4px_4px_0_var(--color-success)]"
        >
          {/* A cart with a check, so the counter reads as "already in your order" at a glance; the group's label says it
              to screen readers. */}
          <span
            aria-hidden="true"
            className="relative flex h-full w-11 flex-none items-center justify-center border-r-2 border-success/30"
          >
            <ShoppingCart className="size-5" />
            <span className="absolute top-2 right-1.5 flex size-3.5 items-center justify-center rounded-full bg-success text-white">
              <Check className="size-2.5" strokeWidth={4} />
            </span>
          </span>
          {shown > minQuantity ? (
            <CounterButton
              label={`Restar ${step}`}
              onClick={() => quantity.set(shown - step)}
            >
              <Minus aria-hidden="true" className="size-5" />
            </CounterButton>
          ) : (
            <CounterButton
              label="Quitar del pedido"
              onClick={() => {
                if (!line) return;
                focusWhenReady("add");
                change.run(
                  () => {
                    markRemoved(true);
                    quantity.cancel();
                    return removeLine(line.lineId);
                  },
                  undefined,
                  // The counter comes back: the focus goes to it, not to the page.
                  () => focusWhenReady("plus"),
                );
              }}
            >
              <Trash2 aria-hidden="true" className="size-5" />
            </CounterButton>
          )}
          <div className="relative flex h-full min-w-0 flex-1 items-center justify-center transition-colors hover:bg-success/15 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:-outline-offset-4 has-[select:focus-visible]:outline-success">
            <output
              aria-live="polite"
              className="text-base font-bold tabular-nums"
            >
              {shown}{" "}
              <small aria-hidden="true" className="font-normal text-success/80">
                u
              </small>
              <span className="sr-only"> unidades</span>
            </output>
            <QuantitySelect
              value={shown}
              options={quantityOptions({
                value: shown,
                min: minQuantity,
                step,
              })}
              onChange={quantity.set}
            />
          </div>
          <CounterButton
            label={`Sumar ${step}`}
            buttonRef={(element) => claim("plus", element)}
            onClick={() => quantity.set(shown + step)}
          >
            <Plus aria-hidden="true" className="size-5" />
          </CounterButton>
        </div>
      ) : (
        <AddButton
          name={name}
          onClick={add}
          buttonRef={(element) => claim("add", element)}
        />
      )}
      {flight}
      <AddedNotice result={result} />
      <p role="status" className="text-small text-error empty:hidden">
        {change.error}
      </p>
    </div>
  );
}

const SAVE_DELAY_MS = 400;

// The counter answers each tap at once and saves the last quantity a moment after the taps stop: a burst of taps is one
// save, and a tap never waits for the server. While the save runs, the optimistic quantity holds until the refreshed
// cart arrives; if it fails, the counter falls back to what the cart holds and the error shows.
function useQuantityDraft(
  line: { lineId: string; quantity: number } | undefined,
  run: ReturnType<typeof useCartAction>["run"],
) {
  const [draft, setDraft] = useState<number | null>(null);
  const [saving, setSaving] = useOptimistic<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsaved = useRef<{ lineId: string; quantity: number } | null>(null);

  function save() {
    clearTimeout(timer.current);
    const next = unsaved.current;
    if (!next) return;
    unsaved.current = null;
    run(() => {
      setSaving(next.quantity);
      setDraft(null);
      return setLineQuantity(next.lineId, next.quantity);
    });
  }

  // Leaving the page within the delay still saves the last tap.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      const next = unsaved.current;
      if (next) void setLineQuantity(next.lineId, next.quantity);
    },
    [],
  );

  return {
    shown: draft ?? saving ?? line?.quantity ?? 0,
    set(quantity: number) {
      if (!line) return;
      setDraft(quantity);
      unsaved.current = { lineId: line.lineId, quantity };
      clearTimeout(timer.current);
      timer.current = setTimeout(save, SAVE_DELAY_MS);
    },
    cancel() {
      clearTimeout(timer.current);
      unsaved.current = null;
      setDraft(null);
    },
  };
}
