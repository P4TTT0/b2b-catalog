import type { BadgeKind } from "@/ui/Badge";

import type { Category } from "./categories";

export type Product = {
  code: string;
  name: string;
  href: string;
  category: Category;
  // Omitted by the data layer when the viewer cannot see prices.
  price?: number;
  // Omitted like price, and when the product is not on sale.
  salePrice?: number;
  // Public: shown to everyone for a product on sale.
  discountPercent?: number;
  minQuantity: number;
  step: number;
  imageUrl?: string;
  badge?: Extract<BadgeKind, "oferta" | "nuevo">;
  hasVariants?: boolean;
  soldOut?: boolean;
};

// The quantity rule in words, so the client knows why the quantity starts where it does and jumps the way it does.
export function quantityRule(min: number, step: number) {
  if (min === 1 && step === 1) return "Se vende por unidad.";
  if (min === step) return `Se vende de a ${step} unidades.`;
  return `Mínimo ${min} unidades, de a ${step}.`;
}
