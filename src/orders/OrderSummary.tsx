"use client";

import { useId, useState } from "react";

import { formatPrice } from "@/catalog/price";

import { SendOrderButton } from "./CartControls";
import { NoteField } from "./NoteField";
import { TotalBreakdown, TotalToggle } from "./TotalDisclosure";
import { minimumProgress, missingForMinimum, type CartTotals } from "./totals";

// The order's totals and the client's note. Below lg it sticks to the bottom of the screen while the lines are on view,
// so the total, the way to the minimum order and the note field are in sight, and it lets go at the end of the order, uncovering the site footer; the
// breakdown opens on tap. From lg it is a panel beside the lines, always open and without a toggle.
// Sending waits for the minimum (a minOrderNet of 0 means this client has none, and no progress shows) and for no sold-out lines, which each line already flags.
export function OrderSummary({
  totals,
  minOrderNet,
  hasSoldOut,
  note,
  onNoteChange,
}: {
  totals: CartTotals;
  minOrderNet: number;
  hasSoldOut: boolean;
  note: string;
  onNoteChange: (note: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const details = useId();
  const missing = missingForMinimum(totals.net, minOrderNet);
  const reached = missing === 0;

  return (
    <aside
      aria-label="Resumen del pedido"
      className="sticky bottom-3 z-20 rounded-lg border-2 border-navy bg-paper p-4 shadow-[0_-6px_18px_rgb(10_36_99/0.14)] lg:top-28 lg:bottom-auto lg:bg-surface lg:p-5 lg:shadow-none"
    >
      <TotalToggle
        total={totals.total}
        open={open}
        controls={details}
        onToggle={() => setOpen(!open)}
        className="lg:hidden"
      />
      <div className="hidden items-center justify-between gap-3 lg:flex">
        <span className="font-bold text-navy">Total con IVA</span>
        <span className="text-2xl font-bold text-navy tabular-nums">
          {formatPrice(totals.total)}
        </span>
      </div>

      <TotalBreakdown
        totals={totals}
        id={details}
        open={open}
        alwaysOpenFromLg
      />

      {minOrderNet > 0 && (
        <>
          <div
            role="progressbar"
            aria-label="Avance hacia el pedido mínimo"
            aria-valuemin={0}
            aria-valuemax={minOrderNet}
            aria-valuenow={Math.min(totals.net, minOrderNet)}
            className="mt-3 h-2 overflow-hidden rounded-full bg-divider"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${reached ? "bg-sale" : "bg-warning"}`}
              style={{
                width: `${minimumProgress(totals.net, minOrderNet)}%`,
              }}
            />
          </div>
          <p
            className={`mt-2 text-small ${reached ? "font-bold text-success" : "text-ink"}`}
          >
            {reached ? (
              "Llegaste al pedido mínimo."
            ) : (
              <>
                Te faltan <strong>{formatPrice(missing)}</strong> + IVA para el
                mínimo.
              </>
            )}
          </p>
        </>
      )}
      {hasSoldOut && (
        <p className="mt-1 text-small font-bold text-error">
          Quitá los productos agotados para enviar tu pedido.
        </p>
      )}
      <NoteField value={note} onChange={onNoteChange} />
      <SendOrderButton disabled={!reached || hasSoldOut} note={note} />
    </aside>
  );
}
