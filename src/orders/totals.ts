import { IVA_RATE_PERCENT } from "@/catalog/price";

export type CartTotals = {
  net: number;
  iva: number;
  total: number;
};

// In cents, so float sums never leak a stray decimal. IVA is 21% of the net total, rounded once (docs/DATABASE.md).
export function cartTotals(
  lines: { quantity: number; unitPrice: number }[],
): CartTotals {
  const netCents = lines.reduce(
    (sum, line) => sum + line.quantity * Math.round(line.unitPrice * 100),
    0,
  );
  const ivaCents = Math.round((netCents * IVA_RATE_PERCENT) / 100);
  return {
    net: netCents / 100,
    iva: ivaCents / 100,
    total: (netCents + ivaCents) / 100,
  };
}

// What the net total still lacks to reach the minimum order (a site setting); 0 once it does.
// Rounded to cents: a float subtraction such as 1 - 0.3 would leave a stray decimal.
export function missingForMinimum(net: number, minOrderNet: number) {
  return Math.max(0, Math.round((minOrderNet - net) * 100) / 100);
}

// How far the net total is towards the minimum order, as a percentage capped at 100; full when there is no minimum.
export function minimumProgress(net: number, minOrderNet: number) {
  return minOrderNet > 0 ? Math.min(100, (net / minOrderNet) * 100) : 100;
}
