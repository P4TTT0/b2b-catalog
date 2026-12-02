import { formatPrice } from "@/catalog/price";

export type ProductFields = {
  displayName: string;
  description: string;
  minQuantity: string;
  step: string;
  // Whole pesos as plain digits, or empty for no sale price.
  salePrice: string;
  // YYYY-MM-DD, or empty.
  newUntil: string;
  // The id of the category the product is filed under, or empty for none.
  categoryId: string;
};

export type ProductErrors = Partial<Record<keyof ProductFields, string>>;

type ValidProduct = {
  displayName: string | null;
  description: string | null;
  minQuantity: number;
  step: number;
  salePrice: number | null;
  newUntil: string | null;
  categoryId: string | null;
};

// The same rules as the products and product_prices checks, so the form explains what the database would reject.
// Quantities are an int column: positive, and within 2^31 - 1 (nine digits stay far under it).
const QUANTITY = /^\d{1,9}$/;
// Whole pesos, within numeric(12, 2): up to 10 digits.
const AMOUNT = /^\d{1,10}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isCalendarDay(text: string) {
  const match = DATE.exec(text);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// The minimum is a whole number of steps (a database check too), which also means it is at least one step. Null when
// either text is not a positive whole number: those have their own error.
export function minQuantityError(minQuantity: string, step: string) {
  const min = minQuantity.trim();
  const by = step.trim();
  if (!QUANTITY.test(min) || !QUANTITY.test(by) || Number(by) < 1) return null;
  return Number(min) % Number(by) === 0
    ? null
    : `La cantidad mínima tiene que ser múltiplo de ${Number(by)}.`;
}

// The smallest multiple of the step that is at least the minimum: 6 with a step of 12 becomes 12. The text comes back
// as it was when either is not a positive whole number, or the minimum already fits.
export function snapMinQuantity(minQuantity: string, step: string) {
  const min = minQuantity.trim();
  const by = step.trim();
  if (!QUANTITY.test(min) || !QUANTITY.test(by) || Number(by) < 1) {
    return minQuantity;
  }
  return Number(min) % Number(by) === 0
    ? minQuantity
    : String(Math.ceil(Number(min) / Number(by)) * Number(by));
}

// listPrice is the product's list price, read by the server, never sent by the form; null when it has no price row.
export function validateProduct(
  fields: ProductFields,
  { listPrice }: { listPrice: number | null },
): { ok: true; product: ValidProduct } | { ok: false; errors: ProductErrors } {
  const minQuantity = fields.minQuantity.trim();
  const step = fields.step.trim();
  const salePrice = fields.salePrice.trim();
  const newUntil = fields.newUntil.trim();
  const categoryId = fields.categoryId.trim();
  const errors: ProductErrors = {};

  if (!QUANTITY.test(minQuantity) || Number(minQuantity) < 1) {
    errors.minQuantity = "Ingresá una cantidad entera mayor a 0.";
  }
  if (!QUANTITY.test(step) || Number(step) < 1) {
    errors.step = "Ingresá una cantidad entera mayor a 0.";
  }
  const multiple = minQuantityError(minQuantity, step);
  if (!errors.minQuantity && multiple) errors.minQuantity = multiple;
  if (salePrice) {
    if (listPrice === null) {
      errors.salePrice = "Este producto no tiene precio de lista.";
    } else if (!AMOUNT.test(salePrice) || Number(salePrice) < 1) {
      errors.salePrice = "Ingresá un monto en pesos mayor a 0, sin decimales.";
    } else if (Number(salePrice) >= listPrice) {
      errors.salePrice = `Tiene que ser menor al precio de lista (${formatPrice(listPrice)}).`;
    }
  }
  if (newUntil && !isCalendarDay(newUntil)) {
    errors.newUntil = "Ingresá una fecha válida.";
  }
  if (categoryId && !UUID.test(categoryId)) {
    errors.categoryId = "Elegí una categoría de la lista.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    product: {
      displayName: fields.displayName.trim() || null,
      description: fields.description.trim() || null,
      minQuantity: Number(minQuantity),
      step: Number(step),
      salePrice: salePrice ? Number(salePrice) : null,
      newUntil: newUntil || null,
      categoryId: categoryId || null,
    },
  };
}
