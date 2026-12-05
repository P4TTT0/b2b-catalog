"use client";

import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { QuantitySelect, quantityOptions } from "./QuantitySelect";

// A quantity that starts at the minimum and moves by whole steps, the only quantities a product sells in. A press on
// the number lists them all. Shared by the product page and the cart; the label lives with the caller (labelledBy).
// optional is a variant's rule: it may be left out, so from 0 "+" jumps to the minimum and at the minimum "−" goes back
// to 0.
// compact is the cart line's size: 40 px tall and 128 px wide, buttons a thumb hits without opening the list, and
// room for a three-digit quantity.
// addDisabled stops "+" alone, for a line that can still shrink but should not grow.
export function QuantityStepper({
  value,
  min,
  step,
  onChange,
  labelledBy,
  optional = false,
  addDisabled = false,
  compact = false,
}: {
  value: number;
  min: number;
  step: number;
  onChange: (quantity: number) => void;
  labelledBy: string;
  optional?: boolean;
  addDisabled?: boolean;
  compact?: boolean;
}) {
  const lowest = optional ? 0 : min;
  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className={`quantity-stepper flex items-center overflow-hidden rounded-md border-2 bg-white ${
        compact ? "h-10 w-32" : "h-14"
      }`}
    >
      <StepButton
        compact={compact}
        label={`Restar ${step}`}
        disabled={value <= lowest}
        onClick={() => onChange(value > min ? value - step : 0)}
      >
        <Minus className={compact ? "size-4" : "size-5"} />
      </StepButton>
      <div
        className={`relative flex h-full items-center justify-center transition-colors hover:bg-surface has-[select:focus-visible]:outline-2 has-[select:focus-visible]:-outline-offset-2 has-[select:focus-visible]:outline-blue ${
          compact ? "min-w-0 flex-1" : "min-w-20 flex-1"
        }`}
      >
        <output
          aria-live="polite"
          className={`font-bold tabular-nums ${compact ? "text-base" : "text-xl"}`}
        >
          {value}
        </output>
        <QuantitySelect
          value={value}
          options={quantityOptions({
            value,
            min,
            step,
            optional,
            max: addDisabled ? value : undefined,
          })}
          onChange={onChange}
        />
      </div>
      <StepButton
        compact={compact}
        label={`Sumar ${step}`}
        disabled={addDisabled}
        onClick={() => onChange(value < min ? min : value + step)}
      >
        <Plus className={compact ? "size-4" : "size-5"} />
      </StepButton>
    </div>
  );
}

function StepButton({
  compact,
  label,
  disabled,
  onClick,
  children,
}: {
  compact: boolean;
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-full flex-none items-center justify-center text-navy ${compact ? "w-10" : "w-14"} transition-colors not-disabled:hover:bg-surface disabled:cursor-not-allowed disabled:bg-agotado-bg disabled:text-line`}
    >
      {children}
    </button>
  );
}
