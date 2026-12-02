"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useId, type MouseEvent } from "react";

import { formatPrice } from "@/catalog/price";
import { ProductPhoto } from "@/catalog/ProductPhoto";
import { QuantityStepper } from "@/catalog/QuantityStepper";

import type { CartLine } from "./cart";
import { ORDER_HEADING_ID } from "./OrderHeading";

// One line of the order: what it is, its quantity and its subtotal. Its controls never wait for the server: the order
// applies each change and saves it behind (CartView).
export function CartLineItem({
  line,
  onQuantity,
  onRemove,
}: {
  line: CartLine;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const label = useId();

  // The line goes at once and takes its button along: the focus moves to the next line, or to the title after the last.
  function remove(event: MouseEvent<HTMLButtonElement>) {
    const next =
      event.currentTarget
        .closest("li")
        ?.nextElementSibling?.querySelector<HTMLElement>(
          "[data-remove-line]",
        ) ?? document.getElementById(ORDER_HEADING_ID);
    next?.focus();
    onRemove();
  }

  return (
    <li className="flex flex-col gap-2.5 rounded-md border-2 bg-white p-2.5 shadow-hard-sm">
      <div className="flex items-start gap-3">
        <div className="relative flex size-14 flex-none items-center justify-center overflow-hidden rounded-sm bg-surface">
          <ProductPhoto
            src={line.imageUrl}
            alt=""
            icon={line.categoryIcon}
            sizes="56px"
            className="object-contain p-1 mix-blend-multiply"
            iconClassName="size-7 text-line"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Link
            href={line.href}
            className="text-product text-ink transition-colors hover:text-blue"
          >
            {line.name}
          </Link>
          {line.variant && (
            <p className="text-small text-muted">{line.variant}</p>
          )}
          <p className="text-[13px] text-muted">
            {formatPrice(line.unitPrice)} c/u
          </p>
          {line.soldOut && (
            <p className="text-small font-bold text-error">
              Se agotó: quitalo o esperá a que vuelva.
            </p>
          )}
        </div>
        <button
          type="button"
          data-remove-line
          onClick={remove}
          className="flex size-[34px] flex-none items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-error focus-visible:outline-2 focus-visible:outline-blue"
        >
          <Trash2 aria-hidden="true" className="size-5" />
          <span className="sr-only">Quitar {line.name}</span>
        </button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span id={label} className="sr-only">
          Cantidad de {line.name}
        </span>
        <QuantityStepper
          compact
          value={line.quantity}
          min={line.minQuantity}
          step={line.step}
          labelledBy={label}
          addDisabled={line.soldOut}
          onChange={onQuantity}
        />
        <p className="text-[21px] leading-none font-bold whitespace-nowrap text-navy tabular-nums">
          {formatPrice(line.unitPrice * line.quantity)}
        </p>
      </div>
    </li>
  );
}
