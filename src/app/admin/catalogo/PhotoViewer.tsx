"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const control =
  "flex size-11 flex-none items-center justify-center rounded-md bg-white text-navy shadow-hard-sm hover:bg-surface disabled:opacity-40 disabled:hover:bg-white focus-ring";

// One of the product's photos at full size, over the drawer. A native modal dialog: Escape, the close button or a click
// around the photo close it, and the left and right arrows (buttons or keys) go through the other photos.
export function PhotoViewer({
  images,
  start,
  onClose,
}: {
  images: { id: string; url: string }[];
  start: number;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  // A photo deleted meanwhile from another tab leaves the index past the end.
  const current = Math.min(index, images.length - 1);
  const image = images[current];

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const go = (step: number) =>
    setIndex(Math.max(0, Math.min(images.length - 1, current + step)));
  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      aria-label={`Foto ${current + 1} de ${images.length}`}
      // Inside the drawer's dialog React would hand this close to the drawer too, which would close it.
      onClose={(event) => {
        event.stopPropagation();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") go(-1);
        if (event.key === "ArrowRight") go(1);
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-navy/85"
    >
      {/* It fills the dialog, so a click around the photo lands on it: that is the backdrop. */}
      <div
        onClick={(event) => event.target === event.currentTarget && close()}
        className="flex h-full flex-col items-center gap-3 p-4 sm:p-6"
      >
        <div className="flex w-full items-center justify-between gap-3">
          <p className="font-bold text-white tabular-nums">
            {current + 1} / {images.length}
          </p>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar"
            className={control}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <div className="flex min-h-0 w-full flex-1 items-center gap-3">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={current === 0}
            aria-label="Foto anterior"
            className={control}
          >
            <ChevronLeft aria-hidden="true" className="size-6" />
          </button>
          <div className="relative h-full min-w-0 flex-1 overflow-hidden rounded-md bg-white">
            {image && (
              <Image
                src={image.url}
                alt={`Foto ${current + 1}`}
                fill
                sizes="100vw"
                className="object-contain p-2"
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={current === images.length - 1}
            aria-label="Foto siguiente"
            className={control}
          >
            <ChevronRight aria-hidden="true" className="size-6" />
          </button>
        </div>
      </div>
    </dialog>
  );
}
