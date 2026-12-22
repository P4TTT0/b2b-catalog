"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type PointerEvent } from "react";

import { Badge } from "@/ui/Badge";

import { accentStyle } from "./categoryStyle";
import { FULL_SIZE, MAX_SCALE } from "./photoZoom";
import { ProductPhoto } from "./ProductPhoto";
import { ProductPhotoViewer } from "./ProductPhotoViewer";
import type { ProductDetail } from "./products";

const arrowClasses =
  "absolute top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-white text-navy opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:opacity-100 pointer-coarse:pointer-events-auto pointer-coarse:opacity-100 focus-ring";

// Everything lives inside the photo, whose box is the same with one photo, many or none, so the purchase panel
// beside it never shifts. At rest: the counter and the dots. On hover or focus: the arrows and the thumbnails (the
// arrows stay on touch screens, which have no hover). With a mouse, hovering the photo magnifies the area under the
// cursor; the photo is also a button that opens it full screen, which is how touch and keyboard users zoom.
export function ProductGallery({ product }: { product: ProductDetail }) {
  const { name, category, imageUrls, badge } = product;
  const [shown, setShown] = useState(0);
  const [viewing, setViewing] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string>();
  // The cursor over the photo, as a percentage of the frame; null while it is outside or the device has no mouse.
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  // The magnified layer loads on the first hover, so touch screens never download it.
  const [magnifierMounted, setMagnifierMounted] = useState(false);
  // It shows only once its photo has loaded: until then its cover would hide the resting photo.
  const [magnifiedUrl, setMagnifiedUrl] = useState<string>();
  const openButton = useRef<HTMLButtonElement>(null);
  const count = imageUrls.length;
  const url = imageUrls[shown];
  // A product without a photo, or whose photo failed, shows the category icon: nothing to zoom.
  const hasPhoto = Boolean(url) && url !== failedUrl;
  const magnified = cursor !== null && magnifiedUrl === url;
  const go = (offset: number) => setShown((shown + offset + count) % count);

  // The viewer lives inside the frame, so its pointer events reach here too: they are not the frame's. Over the
  // arrows, the thumbnails or the badge the photo stays whole, so the controls are used on what they act on.
  const track = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || viewing) return;
    if ((event.target as Element).closest("button") !== openButton.current) {
      setCursor(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setCursor({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    });
    setMagnifierMounted(true);
  };

  return (
    // The hard shadow takes the category's accent; multiply drops a white photo background onto the frame.
    <div
      style={accentStyle(category.accent)}
      onPointerEnter={track}
      onPointerMove={track}
      onPointerLeave={() => setCursor(null)}
      className="group relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-lg border-2 bg-surface shadow-[6px_6px_0_var(--accent)]"
    >
      {/* key: a failed photo falls back only until another one is shown. */}
      <ProductPhoto
        key={url}
        src={url}
        alt={name}
        icon={category.icon}
        priority
        sizes="(min-width: 1024px) 700px, 100vw"
        className="object-contain p-6 mix-blend-multiply"
        iconClassName="size-32 text-line"
        onError={() => setFailedUrl(url)}
      />
      {hasPhoto && (
        <button
          ref={openButton}
          type="button"
          aria-label="Ampliar foto"
          onClick={() => {
            setCursor(null);
            setViewing(true);
          }}
          className="absolute inset-0 cursor-zoom-in -outline-offset-4 focus-visible:outline-2 focus-visible:outline-blue"
        >
          {/* The resting photo is sized for the frame and would blur at 2x: the magnifier shows the same photo at
              the largest size uploaded, scaled around the cursor. */}
          {magnifierMounted && (
            <span
              aria-hidden="true"
              style={{
                transform: magnified ? `scale(${MAX_SCALE})` : undefined,
                transformOrigin: cursor
                  ? `${cursor.x}% ${cursor.y}%`
                  : undefined,
              }}
              className={`pointer-events-none absolute inset-0 bg-surface transition-opacity motion-reduce:transition-none ${
                magnified ? "opacity-100" : "opacity-0"
              }`}
            >
              <Image
                key={url}
                src={url}
                alt=""
                fill
                sizes={FULL_SIZE}
                onLoad={() => setMagnifiedUrl(url)}
                className="object-contain p-6 mix-blend-multiply"
              />
            </span>
          )}
        </button>
      )}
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
      {viewing && (
        <ProductPhotoViewer
          urls={imageUrls}
          name={name}
          start={shown}
          onClose={(index) => {
            setViewing(false);
            setShown(index);
            // Explicit, so the focus returning to the photo does not depend on the browser doing it.
            openButton.current?.focus();
          }}
        />
      )}
    </div>
  );
}
