import Link from "next/link";
import type { CSSProperties } from "react";

import { CardAddToCart } from "@/orders/CardAddToCart";
import { Badge, DiscountBadge } from "@/ui/Badge";
import { Button, buttonClasses } from "@/ui/Button";
import { Bone, TextBone } from "@/ui/Skeleton";

import { CategoryTag } from "./CategoryTag";
import { formatUnitPrice } from "./price";
import { ProductPhoto } from "./ProductPhoto";
import type { Product } from "./product";

export function ProductCard({ product }: { product: Product }) {
  const { name, href, category, imageUrl, badge, price, discountPercent } =
    product;
  return (
    // The name link stretches over the whole card; actions sit above it with z-10.
    <article className="group relative flex h-full flex-col rounded-md border-2 bg-white p-2 shadow-hard-sm transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-[4px_8px_0_var(--color-blue)]">
      {/* Multiply drops the photo's white background onto the frame.
          On desktop a fixed, shorter frame keeps the home's notebook page within a laptop screen. */}
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-sm bg-surface lg:aspect-auto lg:h-36">
        <ProductPhoto
          src={imageUrl}
          alt=""
          icon={category.icon}
          sizes="320px"
          className="object-contain p-3 mix-blend-multiply transition-transform duration-300 ease-out group-hover:scale-105"
          iconClassName="size-14 text-line transition-transform duration-300 ease-out group-hover:scale-110"
        />
        {/* A product on sale shows its "-X%" by the price instead of "OFERTA" here; a new one keeps "NUEVO". */}
        <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          {badge && discountPercent === undefined && <Badge kind={badge} />}
          <CategoryTag category={category} className="ml-auto" />
        </div>
      </div>
      <div className="flex flex-1 flex-col px-2 pt-3 pb-1.5">
        {/* Exactly two lines, so the prices of a row of cards line up whatever the names' length: a longer name ends in an
            ellipsis, and the title shows it whole on hover. The clamp sits on an inner span so its overflow cannot clip
            the link's stretched area. */}
        <Link
          href={href}
          title={name}
          className="block min-h-[2lh] text-product leading-tight text-ink transition-colors group-hover:text-blue after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-blue"
        >
          <span className="line-clamp-2">{name}</span>
        </Link>
        <div className="mt-auto flex flex-col gap-3 pt-2">
          <hr className="border-t-2 border-dashed border-divider" />
          {price !== undefined ? (
            <PriceAndAction product={product} price={price} />
          ) : (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-small text-muted">Precio para clientes</p>
              {discountPercent !== undefined && (
                <DiscountBadge percent={discountPercent} />
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function PriceAndAction({
  product,
  price,
}: {
  product: Product;
  price: number;
}) {
  const {
    code,
    name,
    href,
    hasVariants,
    soldOut,
    salePrice,
    discountPercent,
    minQuantity,
    step,
  } = product;

  const shown = formatUnitPrice(salePrice ?? price);
  const priceEm = (shown.length * 0.53).toFixed(2);
  const badgeEm =
    discountPercent !== undefined &&
    (`-${discountPercent}%`.length * 0.62 + 1.25).toFixed(2);
  return (
    <>
      {/* The old price, small and struck through, above the price, which shows large and without IVA (IVA shows only in
          the totals), with the "-X%" to its right. */}
      <div className="@container flex flex-col">
        {salePrice !== undefined && (
          <del className="text-small whitespace-nowrap text-muted tabular-nums">
            <span className="sr-only">Precio anterior: </span>
            {formatUnitPrice(price)}
          </del>
        )}
        {/* The price never overflows the card, and the "-X%" shares its line, never dropping below it. When they do not
            fit, the badge shrinks first, down to 0.75rem, and only then the price, since the price matters most. Widths
            are estimated from the text: a bold digit is about half an em wide, a badge character about 0.62 em plus
            1.25 em of padding. 0.625rem is the gap, 4px the badge's border. */}
        <div
          className="flex items-center gap-2.5 text-price"
          style={
            {
              "--price-em": priceEm,
              // With no badge, the price may take the whole width.
              "--badge-room": badgeEm
                ? `calc(0.625rem + 4px + ${badgeEm} * 0.75rem)`
                : "0px",
              "--badge-em": badgeEm || undefined,
            } as CSSProperties
          }
        >
          <p className="whitespace-nowrap text-navy tabular-nums">
            {salePrice !== undefined && (
              <span className="sr-only">Precio de oferta: </span>
            )}
            <span
              style={{
                fontSize:
                  "min(1em, calc((100cqi - var(--badge-room)) / var(--price-em)))",
              }}
            >
              {shown}
            </span>
          </p>
          {discountPercent !== undefined && (
            <DiscountBadge
              percent={discountPercent}
              style={{
                fontSize:
                  "clamp(0.75rem, calc((100cqi - 0.625rem - 4px - var(--price-em) * var(--price-size)) / var(--badge-em)), 1rem)",
              }}
            />
          )}
        </div>
      </div>
      {soldOut ? (
        // Above the card link: a sold-out product's button neither acts nor opens the product.
        <Button disabled className="relative z-10">
          Agotado
        </Button>
      ) : hasVariants ? (
        <Link
          href={href}
          className={`${buttonClasses("secondary")} relative z-10`}
        >
          Elegí una variante<span className="sr-only">: {name}</span>
        </Link>
      ) : (
        <CardAddToCart
          code={code}
          name={name}
          minQuantity={minQuantity}
          step={step}
        />
      )}
    </>
  );
}

// The card's frame and rows with an approved client's price and button, the tallest version, so a row of cards keeps
// its height when the products arrive.
export function ProductCardSkeleton() {
  return (
    <div className="flex h-full flex-col rounded-md border-2 bg-white p-2 shadow-hard-sm">
      <div className="aspect-[4/3] rounded-sm bg-surface lg:aspect-auto lg:h-36" />
      <div className="flex flex-1 flex-col px-2 pt-3 pb-1.5">
        <div className="text-product leading-tight">
          <TextBone className="w-full" />
          <TextBone className="w-2/3" />
        </div>
        <div className="mt-auto flex flex-col gap-3 pt-2">
          <div className="border-t-2 border-dashed border-divider" />
          <TextBone className="w-[4.5em] text-price" />
          <Bone className="h-11" />
        </div>
      </div>
    </div>
  );
}
