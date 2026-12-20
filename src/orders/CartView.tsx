"use client";

import Link from "next/link";
import { useOptimistic, useState } from "react";

import { buttonClasses } from "@/ui/Button";
import { Bone, LoadingStatus, TextBone } from "@/ui/Skeleton";

import {
  clearCart,
  removeLine,
  setLineQuantity,
  type CartActionResult,
} from "./actions";
import type { CartLine } from "./cart";
import { ClearCartButton, useCartAction } from "./CartControls";
import { CartLineItem } from "./CartLineItem";
import { ORDER_HEADING_ID, OrderHeading } from "./OrderHeading";
import { OrderSummary } from "./OrderSummary";
import { cartTotals } from "./totals";

type Change =
  | { kind: "quantity"; id: string; quantity: number }
  | { kind: "remove"; id: string }
  | { kind: "clear" };

function applyChange(lines: CartLine[], change: Change) {
  switch (change.kind) {
    case "quantity":
      return lines.map((line) =>
        line.id === change.id ? { ...line, quantity: change.quantity } : line,
      );
    case "remove":
      return lines.filter((line) => line.id !== change.id);
    case "clear":
      return [];
  }
}

// Every change shows at once, in the lines and in the totals, and is saved behind: no control waits for the server. A
// failure puts the order back as the server has it and says so.
export function CartView({
  lines: saved,
  minOrderNet,
}: {
  lines: CartLine[];
  minOrderNet: number;
}) {
  const [lines, change] = useOptimistic(saved, applyChange);
  const { error, run } = useCartAction();
  const [note, setNote] = useState("");
  const save = (next: Change, action: () => Promise<CartActionResult>) =>
    run(() => {
      change(next);
      return action();
    });
  const focusHeading = () => document.getElementById(ORDER_HEADING_ID)?.focus();

  // The heading is the same element with or without lines, so it keeps the focus when the last line goes.
  return (
    <>
      <OrderHeading count={lines.length > 0 ? lines.length : undefined}>
        {lines.length > 0 && (
          <ClearCartButton
            onClear={() => {
              focusHeading();
              save({ kind: "clear" }, clearCart);
            }}
          />
        )}
      </OrderHeading>
      <p role="status" className="text-small text-error empty:hidden">
        {error}
      </p>
      {lines.length === 0 ? (
        <section
          aria-labelledby="empty-cart"
          className="flex flex-col items-start gap-4 rounded-lg border-2 bg-paper p-6 lg:p-8"
        >
          <h2 id="empty-cart" className="text-xl font-bold text-navy">
            Tu pedido está vacío.
          </h2>
          <p>Agregá productos desde el catálogo y vas a verlos acá.</p>
          <Link href="/" className={buttonClasses("primary")}>
            Ver productos
          </Link>
        </section>
      ) : (
        // minmax(0, 1fr): a line never widens the column past the screen. The summary sticks inside this grid, so it
        // releases at the end of the order.
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
          <ul className="flex flex-col gap-3">
            {lines.map((line) => (
              <CartLineItem
                key={line.id}
                line={line}
                onQuantity={(quantity) =>
                  save({ kind: "quantity", id: line.id, quantity }, () =>
                    setLineQuantity(line.id, quantity),
                  )
                }
                onRemove={() =>
                  save({ kind: "remove", id: line.id }, () =>
                    removeLine(line.id),
                  )
                }
              />
            ))}
          </ul>
          <OrderSummary
            totals={cartTotals(lines)}
            minOrderNet={minOrderNet}
            hasSoldOut={lines.some((line) => line.soldOut)}
            note={note}
            onNoteChange={setNote}
          />
        </div>
      )}
    </>
  );
}

// Three lines and the summary, in the same grid as the order. The title stays real: the page renders it outside.
export function CartViewSkeleton() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
      <LoadingStatus label="Cargando tu pedido…" />
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((line) => (
          <div
            key={line}
            className="flex flex-col gap-2.5 rounded-md border-2 bg-white p-2.5 shadow-hard-sm"
          >
            <div className="flex items-start gap-3">
              <div className="size-14 flex-none rounded-sm bg-surface" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <TextBone className="w-3/4 text-product" />
                <TextBone className="w-24 text-[13px]" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Bone className="h-10 w-32" />
              <TextBone className="w-28 text-[21px] leading-none" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-lg border-2 bg-paper p-4 lg:bg-surface lg:p-5">
        <TextBone className="w-full text-2xl" />
        <Bone className="h-2 rounded-full" />
        <TextBone className="w-3/4 text-small" />
        <Bone className="mt-4 h-12" />
      </div>
    </div>
  );
}
