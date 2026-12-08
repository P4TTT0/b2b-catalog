import Link from "next/link";

import { DiscountBadge } from "@/ui/Badge";
import { buttonClasses } from "@/ui/Button";
import { Bone, LoadingStatus, TextBone } from "@/ui/Skeleton";

import { BackLink } from "./BackLink";
import { Breadcrumb } from "./Breadcrumb";
import { ProductCard } from "./ProductCard";
import { ProductGallery } from "./ProductGallery";
import { PurchaseForm } from "./PurchaseForm";
import { quantityRule, type Product } from "./product";
import type { ProductDetail as Detail } from "./products";
import { variantsTitleClasses } from "./variantStyle";
import { VariantSwatch } from "./VariantSwatch";

export function ProductDetail({
  product,
  related,
}: {
  product: Detail;
  related: Product[];
}) {
  const {
    name,
    category,
    subcategory,
    description,
    variants,
    href,
    price,
    discountPercent,
    minQuantity,
    step,
  } = product;
  const categoryHref = `/categorias/${category.slug}`;

  return (
    <main className="page-width flex flex-col gap-12 pt-4 lg:gap-16 lg:pt-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-start gap-3">
          <BackLink fallback={categoryHref} />
          <Breadcrumb
            links={[
              { href: categoryHref, label: category.name },
              // The only place the subcategory shows: the trail, after the category.
              ...(subcategory
                ? [
                    {
                      href: `/categorias/${subcategory.slug}`,
                      label: subcategory.name,
                    },
                  ]
                : []),
            ]}
            current={name}
          />
        </div>

        {/* From lg the panel is at least as tall as the photo, with its button at the bottom, so neither leaves a gap. */}
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="lg:self-start">
            <ProductGallery product={product} />
          </div>

          <div className="flex flex-col overflow-hidden rounded-lg border-2 bg-white shadow-hard">
            <h1 className="border-b-2 bg-surface px-5 py-4 text-2xl leading-tight lg:text-3xl font-bold text-navy">
              {name}
            </h1>
            <div className="flex flex-1 flex-col gap-5 p-5">
              {price !== undefined ? (
                <PurchaseForm product={product} price={price} />
              ) : (
                <>
                  {variants.length > 0 && (
                    <section
                      aria-labelledby="variants"
                      className="flex flex-col gap-3"
                    >
                      <h2 id="variants" className={variantsTitleClasses}>
                        Variantes
                      </h2>
                      {/* A sold-out variant stays in the row, struck through, so it does not push the panel down. */}
                      <ul className="flex flex-wrap gap-2">
                        {variants.map((v) => (
                          <li
                            key={v.name}
                            className={`inline-flex min-h-10 items-center gap-2 rounded-full border-2 px-3 font-bold ${
                              v.soldOut
                                ? "border-line bg-agotado-bg text-agotado"
                                : "bg-white text-navy"
                            }`}
                          >
                            <VariantSwatch name={v.name} soldOut={v.soldOut} />
                            <span className={v.soldOut ? "line-through" : ""}>
                              {v.name}
                            </span>
                            {v.soldOut && (
                              <span className="sr-only">, agotado</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  <p className="text-small text-muted">
                    {quantityRule(minQuantity, step)}
                  </p>
                  <div className="mt-auto flex flex-col items-start gap-4">
                    {discountPercent !== undefined && (
                      <DiscountBadge percent={discountPercent} />
                    )}
                    <p>
                      Los precios son solo para clientes. Ingresá con tu cuenta
                      para verlos y hacer tu pedido.
                    </p>
                    <Link
                      href={`/ingresar?next=${encodeURIComponent(href)}`}
                      className={buttonClasses("primary")}
                    >
                      Ingresá para ver el precio
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {description && (
          <section
            aria-labelledby="description"
            className="flex max-w-prose flex-col gap-2"
          >
            <h2 id="description" className="text-xl font-bold text-navy">
              Descripción
            </h2>
            <p className="text-body whitespace-pre-line">{description}</p>
          </section>
        )}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="related" className="text-section text-navy">
              <span className="highlight">También te puede servir</span>
            </h2>
            <Link href={categoryHref} className={buttonClasses("secondary")}>
              Ver {category.name.toLowerCase()}
            </Link>
          </div>
          {/* Below sm the cards scroll sideways, like the home rails, so four of them do not make the page long. */}
          <ul className="-mx-1 -mt-2 flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto px-1 pt-2 pb-3 [scrollbar-width:none] sm:m-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:p-0 md:gap-6 xl:grid-cols-4">
            {related.map((item) => (
              <li
                key={item.code}
                className="w-[78%] flex-none snap-start sm:w-auto"
              >
                <ProductCard product={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

// The photo and the purchase panel with an approved client's price, stepper and button. The photo's shadow takes
// celeste, the main accent, until the product says its category.
export function ProductDetailSkeleton() {
  return (
    <main className="page-width flex flex-col gap-6 pt-4 lg:pt-8">
      <LoadingStatus label="Cargando el producto…" />
      <div className="flex flex-col items-start gap-3">
        <TextBone className="w-20" />
        <TextBone className="w-48 text-small" />
      </div>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="aspect-4/3 rounded-lg border-2 bg-surface shadow-[6px_6px_0_var(--color-celeste)] lg:self-start" />
        <div className="flex flex-col overflow-hidden rounded-lg border-2 bg-white shadow-hard">
          <div className="border-b-2 bg-surface px-5 py-4">
            <TextBone className="w-3/4 text-2xl leading-tight lg:text-3xl" />
          </div>
          <div className="flex flex-1 flex-col gap-5 p-5">
            <TextBone className="w-[5em] text-4xl leading-none" />
            <div className="flex flex-col gap-2">
              <TextBone className="w-20 text-small" />
              <Bone className="h-14" />
              <TextBone className="w-48 text-small" />
            </div>
            <div className="mt-auto flex flex-col gap-5">
              <div className="border-t-2 border-dashed border-divider pt-3">
                <TextBone className="w-full text-2xl" />
              </div>
              <Bone className="h-12" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
