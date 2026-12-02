const arsFormat = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

const wholePesosFormat = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

// Prices are listed without IVA; IVA shows only in the totals.
export const IVA_RATE_PERCENT = 21;

// A whole number with es-AR dots (always, even from 4 digits), without symbol or decimals.
const wholeFormat = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 0,
  useGrouping: "always",
});

export function formatWholeNumber(amount: number) {
  return wholeFormat.format(amount);
}

export function formatPrice(amount: number) {
  return arsFormat.format(amount);
}

// A unit price (cards, search, product page) drops ",00" to keep it short; cents that count still show. Totals keep
// formatPrice.
export function formatUnitPrice(amount: number) {
  return Math.round(amount * 100) % 100 === 0
    ? wholePesosFormat.format(amount)
    : arsFormat.format(amount);
}
