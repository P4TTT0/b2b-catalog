"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { PhotoDots } from "@/ui/PhotoDots";
import { PhotoThumbs } from "@/ui/PhotoThumbs";

const roundButton =
  "absolute flex size-10 items-center justify-center rounded-full border-2 bg-white text-navy focus-ring";
const arrowClasses = `${roundButton} top-1/2 -translate-y-1/2 opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:opacity-100 pointer-coarse:pointer-events-auto pointer-coarse:opacity-100`;

// One of the product's photos at full size, over the drawer, in the look of the public gallery: the counter and the
// dots at rest, the arrows and the thumbnails on hover or focus. A native modal dialog: Escape, the close button or a
// click around the card close it, and the arrow keys go through the other photos.
export function PhotoViewer({
  urls,
  start,
  onClose,
}: {
  urls: string[];
  start: number;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  const count = urls.length;
  // A photo deleted meanwhile from another tab leaves the index past the end.
  const current = Math.min(index, count - 1);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const go = (offset: number) => setIndex((current + offset + count) % count);
  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      aria-label={`Foto ${current + 1} de ${count}`}
      // Inside the drawer's dialog React would hand this close to the drawer too, which would close it.
      onClose={(event) => {
        event.stopPropagation();
        onClose();
      }}
      onKeyDown={(event) => {
        if (count < 2) return;
        const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (offset === undefined) return;
        // Otherwise the arrows also scroll the thumbnail strip when it has the focus.
        event.preventDefault();
        go(offset);
      }}
      // The card fills the dialog, so a click that lands on the dialog itself is a click on the backdrop.
      onClick={(event) => event.target === event.currentTarget && close()}
      className="group m-auto aspect-square h-auto max-h-none w-[min(calc(100vw-2rem),85vh,720px)] max-w-none overflow-hidden rounded-lg border-2 bg-surface p-0 backdrop:bg-navy/85"
    >
      <Image
        src={urls[current]}
        alt={`Foto ${current + 1}`}
        fill
        sizes="720px"
        className="object-contain p-6 mix-blend-multiply"
      />
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar"
        className={`${roundButton} top-4 left-4`}
      >
        <X aria-hidden="true" className="size-5" />
      </button>
      {count > 1 && (
        <>
          <span className="absolute top-4 right-4 rounded-full bg-navy/80 px-2.5 py-0.5 text-small font-bold text-white tabular-nums">
            <span className="sr-only">Foto </span>
            {current + 1}/{count}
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
          <PhotoDots count={count} current={current} />
          <PhotoThumbs
            urls={urls}
            current={current}
            onSelect={setIndex}
            renderPhoto={(url) => (
              <Image
                src={url}
                alt=""
                fill
                sizes="52px"
                className="object-contain p-1 mix-blend-multiply"
              />
            )}
          />
        </>
      )}
    </dialog>
  );
}
