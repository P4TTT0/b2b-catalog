"use client";

import { Check } from "lucide-react";
import { Suspense, useId, useState } from "react";

import { AddToCartButton } from "@/orders/AddToCartButton";
import { useCartLine } from "@/orders/CartSnapshot";
import { TotalBreakdown, TotalToggle } from "@/orders/TotalDisclosure";
import { cartTotals } from "@/orders/totals";
import { DiscountBadge } from "@/ui/Badge";
import { Button } from "@/ui/Button";

import { formatUnitPrice } from "./price";
import { quantityRule } from "./product";
import type { ProductDetail, Variant } from "./products";
import { QuantityStepper } from "./QuantityStepper";
import { variantsTitleClasses } from "./variantStyle";
import { VariantSwatch } from "./VariantSwatch";

// Price, quantities and total for a client who can see prices; the panel around it comes from ProductDetail.
// A product with variants takes a quantity per variant, so one add puts several of them in the order. The first
// variant in stock starts at the minimum, so ordering a single one is still one click.
export function PurchaseForm({
  product,
  price,
}: {
  product: ProductDetail;
  price: number;
}) {
  const {
    code,
    name,
    variants,
    minQuantity,
    step,
    soldOut,
    salePrice,
    discountPercent,
  } = product;
  const unitPrice = salePrice ?? price;
  // Keyed by variant name; a product without variants has one quantity, under "".
  const initial = (): Record<string, number> => {
    if (variants.length === 0) return { "": minQuantity };
    const first = variants.find((v) => !v.soldOut);
    return Object.fromEntries(
      variants.map((v) => [v.name, v === first ? minQuantity : 0]),
    );
  };
  const [quantities, setQuantities] = useState(initial);
  const [totalOpen, setTotalOpen] = useState(false);
  const quantityLabel = useId();
  const totalDetails = useId();

  const lines = Object.entries(quantities)
    .filter(([, quantity]) => quantity > 0)
    .map(([variant, quantity]) => ({
      variant: variants.length > 0 ? variant : null,
      quantity,
    }));
  const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const totals = cartTotals([{ quantity: totalQuantity, unitPrice }]);
  const setQuantity = (key: string, quantity: number) =>
    setQuantities((current) => ({ ...current, [key]: quantity }));

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="flex flex-col gap-2">
        {salePrice !== undefined && (
          <del className="text-lg text-muted tabular-nums">
            <span className="sr-only">Precio anterior: </span>
            {formatUnitPrice(price)}
          </del>
        )}
        {/* The same "-X%" as the product cards, to the right of the price. */}
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-4xl leading-none font-bold text-navy tabular-nums">
            {salePrice !== undefined && (
              <span className="sr-only">Precio de oferta: </span>
            )}
            {formatUnitPrice(unitPrice)}
          </p>
          {discountPercent !== undefined && (
            <DiscountBadge percent={discountPercent} />
          )}
        </div>
      </div>

      {variants.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className={`pb-1 ${variantsTitleClasses}`}>Variantes</legend>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="text-small text-muted">
              {quantityRule(minQuantity, step)}
            </p>
            {/* The list can scroll the picked variants out of view; this keeps them counted. Always rendered, even
                empty, so the live region exists before its text changes and screen readers announce it. */}
            <p aria-live="polite" className="text-small font-bold text-success">
              {lines.length > 0 &&
                `${lines.length} ${lines.length === 1 ? "elegido" : "elegidos"} · ${totalQuantity} u.`}
            </p>
          </div>
          {/* From lg a long list scrolls inside the panel, a little over five rows, so the cut row shows there is
              more; below lg the page is one column and a scroll inside it would trap the thumb. */}
          <ul className="scroll-shadows flex flex-col divide-y-2 divide-dashed divide-divider border-t-2 border-dashed border-divider lg:max-h-80 lg:overflow-y-auto">
            {variants.map((variant) => (
              <VariantRow
                key={variant.name}
                code={code}
                variant={variant}
                quantity={quantities[variant.name]}
                minQuantity={minQuantity}
                step={step}
                onChange={(quantity) => setQuantity(variant.name, quantity)}
              />
            ))}
          </ul>
        </fieldset>
      ) : (
        !soldOut && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span id={quantityLabel} className={variantsTitleClasses}>
                Cantidad
              </span>
              <InOrder code={code} variant={null} />
            </div>
            <QuantityStepper
              value={quantities[""]}
              min={minQuantity}
              step={step}
              onChange={(quantity) => setQuantity("", quantity)}
              labelledBy={quantityLabel}
            />
            <p className="text-small text-muted">
              {quantityRule(minQuantity, step)}
            </p>
          </div>
        )
      )}

      {/* mt-auto: when the panel is as tall as the photo beside it, the total and the button sit at its bottom. */}
      <div className="mt-auto flex flex-col gap-5">
        {soldOut ? (
          <Button disabled>Agotado</Button>
        ) : (
          <>
            <div className="border-t-2 border-dashed border-divider pt-3">
              <TotalToggle
                total={totals.total}
                open={totalOpen}
                controls={totalDetails}
                onToggle={() => setTotalOpen(!totalOpen)}
                opensDown
              />
              <TotalBreakdown
                totals={totals}
                id={totalDetails}
                open={totalOpen}
              />
            </div>

            <AddToCartButton
              code={code}
              lines={lines}
              disabled={lines.length === 0}
              onAdded={() => setQuantities(initial())}
            >
              Agregá al carrito
              <span className="sr-only">: {name}</span>
            </AddToCartButton>
          </>
        )}
      </div>
    </div>
  );
}

// A variant is either left out or ordered by the product's rule: an optional stepper.
function VariantRow({
  code,
  variant,
  quantity,
  minQuantity,
  step,
  onChange,
}: {
  code: string;
  variant: Variant;
  quantity: number;
  minQuantity: number;
  step: number;
  onChange: (quantity: number) => void;
}) {
  const label = useId();
  return (
    <li className="flex min-h-14 items-center gap-3 py-2">
      <VariantSwatch name={variant.name} soldOut={variant.soldOut} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span
          id={label}
          className={`font-bold ${variant.soldOut ? "text-agotado" : "text-navy"}`}
        >
          {variant.name}
        </span>
        {/* Hidden, but aria-labelledby still reads it: the stepper is "Cantidad de Rojo". */}
        <span id={`${label}-quantity`} hidden>
          Cantidad de
        </span>
        <InOrder code={code} variant={variant.name} />
      </div>
      {variant.soldOut ? (
        <span className="rounded-full bg-agotado-bg px-3 py-1 text-small font-bold text-agotado">
          Agotado
        </span>
      ) : (
        <QuantityStepper
          compact
          optional
          value={quantity}
          min={minQuantity}
          step={step}
          labelledBy={`${label}-quantity ${label}`}
          onChange={onChange}
        />
      )}
    </li>
  );
}

// How much of the product or variant the order already holds, from the cart snapshot. Nothing while it loads.
function InOrder({ code, variant }: { code: string; variant: string | null }) {
  return (
    <Suspense fallback={null}>
      <InOrderQuantity code={code} variant={variant} />
    </Suspense>
  );
}

function InOrderQuantity({
  code,
  variant,
}: {
  code: string;
  variant: string | null;
}) {
  const line = useCartLine(code, variant);
  if (!line) return null;
  return (
    <span className="inline-flex items-center gap-1 text-small font-bold text-success">
      <Check aria-hidden="true" className="size-4 flex-none" strokeWidth={3} />
      {line.quantity} en tu pedido
    </span>
  );
}
