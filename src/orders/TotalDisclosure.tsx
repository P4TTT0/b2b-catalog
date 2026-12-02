import { ChevronDown, ChevronUp } from "lucide-react";

import { IVA_RATE_PERCENT, formatPrice } from "@/catalog/price";

import type { CartTotals } from "./totals";

// The "Total con IVA" row and its breakdown: the cart's summary and the product page's purchase panel show the same
// totals the same way. The row toggles the breakdown; the caller owns the open state and the ids.
export function TotalToggle({
  total,
  open,
  controls,
  onToggle,
  opensDown = false,
  className = "",
}: {
  total: number;
  open: boolean;
  controls: string;
  onToggle: () => void;
  // The cart summary sits at the bottom of the screen and opens upward; the product panel opens downward.
  opensDown?: boolean;
  className?: string;
}) {
  const Chevron = opensDown ? ChevronDown : ChevronUp;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={`flex w-full items-center justify-between gap-3 text-left focus-visible:outline-2 focus-visible:outline-blue ${className}`}
    >
      <span className="font-bold text-navy">Total con IVA</span>
      <span className="flex items-center gap-2">
        <span className="text-2xl font-bold text-navy tabular-nums">
          {formatPrice(total)}
        </span>
        <Chevron
          aria-hidden="true"
          className={`size-5 text-navy transition-transform duration-240 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </span>
    </button>
  );
}

// Collapsed, the rows are also invisible, which keeps them out of the accessibility tree. alwaysOpenFromLg is for the
// cart's side panel, where the toggle is hidden and the rows always show.
export function TotalBreakdown({
  totals,
  id,
  open,
  alwaysOpenFromLg = false,
}: {
  totals: CartTotals;
  id: string;
  open: boolean;
  alwaysOpenFromLg?: boolean;
}) {
  const collapsed = alwaysOpenFromLg
    ? "grid-rows-[0fr] max-lg:invisible"
    : "grid-rows-[0fr] invisible";
  return (
    <div
      id={id}
      className={`grid transition-[grid-template-rows,visibility] duration-240 ease-out motion-reduce:transition-none ${alwaysOpenFromLg ? "lg:grid-rows-[1fr]" : ""} ${open ? "grid-rows-[1fr]" : collapsed}`}
    >
      <div className="overflow-hidden">
        <dl className="flex flex-col gap-1.5 pt-3 tabular-nums">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Subtotal sin IVA</dt>
            <dd className="font-bold">{formatPrice(totals.net)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">IVA {IVA_RATE_PERCENT}%</dt>
            <dd>{formatPrice(totals.iva)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
