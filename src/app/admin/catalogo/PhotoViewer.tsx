"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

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
          <div
            aria-hidden="true"
            className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5 transition-opacity group-has-[:focus-visible]:opacity-0 group-hover:opacity-0"
          >
            {urls.map((url, position) => (
              <span
                key={position}
                className={`h-2 rounded-full transition-[width,background-color] ${
                  position === current ? "w-5 bg-navy" : "w-2 bg-navy/25"
                }`}
              />
            ))}
          </div>
          <ul className="pointer-events-none absolute bottom-3 left-1/2 flex w-fit max-w-[calc(100%-1.5rem)] -translate-x-1/2 translate-y-2 gap-2 overflow-x-auto rounded-md border-2 bg-paper/90 p-2 opacity-0 transition-[opacity,translate] group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:translate-y-0 group-has-[:focus-visible]:opacity-100 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100">
            {urls.map((url, position) => (
              <li key={position} className="flex-none">
                <button
                  type="button"
                  aria-label={`Ver foto ${position + 1}`}
                  aria-current={position === current ? "true" : undefined}
                  onClick={() => setIndex(position)}
                  className={`relative block size-13 overflow-hidden rounded-sm border-2 bg-surface transition-colors focus-ring ${
                    position === current
                      ? "border-navy"
                      : "border-divider hover:border-blue"
                  }`}
                >
                  <Image
                    src={url}
                    alt=""
                    fill
                    sizes="52px"
                    className="object-contain p-1 mix-blend-multiply"
                  />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </dialog>
  );
}
