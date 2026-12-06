"use client";

// How many steps above the minimum the list offers. A larger quantity already chosen is listed too.
const LISTED_STEPS = 100;

// The quantities "+" reaches: the minimum and then whole steps. `optional` puts 0 first, for a variant that may be left
// out. `max` caps the list, for a line that should not grow.
export function quantityOptions({
  value,
  min,
  step,
  optional = false,
  max,
}: {
  value: number;
  min: number;
  step: number;
  optional?: boolean;
  max?: number;
}) {
  const top = max ?? Math.max(value, min + step * (LISTED_STEPS - 1));
  const options = optional ? [0] : [];
  for (let quantity = min; quantity <= top; quantity += step) {
    options.push(quantity);
  }
  // A line saved before the product's rule changed may hold a quantity off it: it is listed, so the select shows it.
  if (!options.includes(value)) options.push(value);
  return options.sort((a, b) => a - b);
}

// A native select laid invisibly over the quantity a stepper shows, so a press on the number opens the list of every
// quantity and picks one in a single move. Native, so a phone opens its own picker and keyboards and screen readers
// get the usual select. The parent is `relative` and shows the focus ring through has-[select:focus-visible].
// overflow-hidden: a customizable select's content (number and picker icon) is wider than a narrow box, and the
// invisible overflow would otherwise cover the stepper's "+" and take its taps.
export function QuantitySelect({
  value,
  options,
  onChange,
}: {
  value: number;
  options: number[];
  onChange: (quantity: number) => void;
}) {
  return (
    <select
      aria-label="Elegir cantidad"
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="quantity-select absolute inset-0 size-full cursor-pointer overflow-hidden opacity-0"
    >
      {options.map((quantity) => (
        <option key={quantity} value={quantity}>
          {quantity}
        </option>
      ))}
    </select>
  );
}
