"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/ui/Badge";

import { accentStyle } from "./categoryStyle";
import { ProductPhoto } from "./ProductPhoto";
import type { ProductDetail } from "./products";

const arrowClasses =
  "absolute top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-white text-navy opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:opacity-100 pointer-coarse:pointer-events-auto pointer-coarse:opacity-100 focus-ring";

// Everything lives inside the photo, whose box is the same with one photo, many or none, so the purchase panel
// beside it never shifts. At rest: the counter and the dots. On hover or focus: the arrows and the thumbnails (the
// arrows stay on touch screens, which have no hover).
export function ProductGallery({ product }: { product: ProductDetail }) {
  const { name, category, imageUrls, badge } = product;
  const [shown, setShown] = useState(0);
  const count = imageUrls.length;
  const go = (offset: number) => setShown((shown + offset + count) % count);

  return (
    // The hard shadow takes the category's accent; multiply drops a white photo background onto the frame.
    <div
      style={accentStyle(category.accent)}
      className="group relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-lg border-2 bg-surface shadow-[6px_6px_0_var(--accent)]"
    >
      {/* key: a failed photo falls back only until another one is shown. */}
      <ProductPhoto
        key={imageUrls[shown]}
        src={imageUrls[shown]}
        alt={name}
        icon={category.icon}
        priority
        sizes="(min-width: 1024px) 700px, 100vw"
        className="object-contain p-6 mix-blend-multiply"
        iconClassName="size-32 text-line"
      />
      {badge && (
        <div className="absolute top-4 left-4">
          <Badge kind={badge} />
        </div>
      )}
      {count > 1 && (
        <>
          <span className="absolute top-4 right-4 rounded-full bg-navy/80 px-2.5 py-0.5 text-small font-bold text-white tabular-nums">
            <span className="sr-only">Foto </span>
            {shown + 1}/{count}
          </span>
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={() => go(-1)}
            className={`${arrowClasses} left-3`}
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Foto siguiente"
            onClick={() => go(1)}
            className={`${arrowClasses} right-3`}
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
          <div
            aria-hidden="true"
            className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5 transition-opacity group-has-[:focus-visible]:opacity-0 group-hover:opacity-0"
          >
            {imageUrls.map((url, index) => (
              <span
                key={index}
                className={`h-2 rounded-full transition-[width,background-color] ${
                  index === shown ? "w-5 bg-navy" : "w-2 bg-navy/25"
                }`}
              />
            ))}
          </div>
          <ul className="pointer-events-none absolute bottom-3 left-1/2 flex w-fit max-w-[calc(100%-1.5rem)] -translate-x-1/2 translate-y-2 gap-2 overflow-x-auto rounded-md border-2 bg-paper/90 p-2 opacity-0 transition-[opacity,translate] group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:translate-y-0 group-has-[:focus-visible]:opacity-100 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100">
            {imageUrls.map((url, index) => (
              <li key={index} className="flex-none">
                <button
                  type="button"
                  aria-label={`Ver foto ${index + 1}`}
                  aria-current={index === shown ? "true" : undefined}
                  onClick={() => setShown(index)}
                  className={`relative block size-13 overflow-hidden rounded-sm border-2 bg-surface transition-colors focus-ring ${
                    index === shown
                      ? "border-navy"
                      : "border-divider hover:border-blue"
                  }`}
                >
                  <ProductPhoto
                    src={url}
                    alt=""
                    icon={category.icon}
                    sizes="52px"
                    className="object-contain p-1 mix-blend-multiply"
                    iconClassName="m-auto size-5 text-line"
                  />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
