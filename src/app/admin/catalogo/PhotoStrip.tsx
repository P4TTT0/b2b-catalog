"use client";

import { Check, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState, type DragEvent } from "react";

import { ActionHint } from "@/ui/ActionHint";
import { DRAG_THRESHOLD, useReorderDrag } from "@/ui/useReorderDrag";

import { MAX_PHOTOS } from "./photoCount";
import { ACCEPTED_TYPES } from "./photoResize";
import { PhotoViewer } from "./PhotoViewer";
import type { DraftPhoto } from "./usePhotoDraft";

const focus = "focus-ring";

const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes("Files");

// The product's photos in the order the site shows them: the first one is the main photo. Photos are
// reordered by dragging one onto another (pointer events, so it works with a finger too), or with the left and right
// arrow keys while a photo has the focus; a click that does not drag, or Enter, opens it large. Image files dropped on
// the strip, or picked with the empty slot, are added.
// Nothing is saved here: the panel does it with Guardar (usePhotoDraft). A new photo sits in its place from the start:
// dimmed while it waits, with a spinner while it goes up, and clear with a check once it is ready to save.
export function PhotoStrip({
  photos,
  onAdd,
  onRemove,
  onReorder,
}: {
  photos: DraftPhoto[];
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onReorder: (ids: string[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const helpId = useId();
  const [filesOver, setFilesOver] = useState(false);
  // The index of the photo open large, if any.
  const [viewing, setViewing] = useState<number | null>(null);
  // Where the last press started: a click that ends away from it was a drag, which reorders instead of opening.
  const pressed = useRef({ x: 0, y: 0 });

  function move(from: number, to: number) {
    if (to < 0 || to >= photos.length || to === from) return;
    const ids = photos.map((image) => image.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    onReorder(ids);
  }

  const { dragging, announcement, itemProps, gripProps, liftStyle, dropSide } =
    useReorderDrag({
      ids: photos.map((image) => image.id),
      axis: "horizontal",
      onMove: move,
    });

  const added = photos.filter((photo) => photo.upload);
  const ready = added.filter((photo) => photo.upload?.status === "ready");
  const hasRoom = photos.length < MAX_PHOTOS;

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setFilesOver(true);
      }}
      onDragLeave={() => setFilesOver(false)}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setFilesOver(false);
        onAdd([...event.dataTransfer.files]);
      }}
      className={`flex flex-col gap-3 rounded-md ${
        filesOver ? "outline-2 outline-offset-4 outline-blue" : ""
      }`}
    >
      <p id={titleId} className="sr-only">
        Fotos del producto: la primera es la principal
      </p>
      <p id={helpId} className="sr-only">
        Con la flecha izquierda o derecha movés la foto.
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {ready.length < added.length && (
        <div className="flex flex-col gap-1.5">
          <p className="text-small font-bold text-navy tabular-nums">
            Subiendo fotos: {ready.length} de {added.length}
          </p>
          <progress
            aria-label="Fotos subidas"
            value={ready.length}
            max={added.length}
            className="h-2 w-full overflow-hidden rounded-full bg-divider [&::-moz-progress-bar]:bg-blue [&::-webkit-progress-bar]:bg-divider [&::-webkit-progress-value]:bg-blue [&::-webkit-progress-value]:transition-[width]"
          />
        </div>
      )}
      <ul className="grid grid-cols-5 gap-2">
        {photos.map((image, index) => {
          const grip = gripProps(image.id);
          const side = dropSide(image.id);
          const pending = image.upload && image.upload.status !== "ready";
          return (
            <li
              key={image.id}
              {...itemProps(image.id)}
              {...grip}
              style={{ ...grip.style, ...liftStyle(image.id) }}
              onPointerDownCapture={(event) => {
                pressed.current = { x: event.clientX, y: event.clientY };
              }}
              onClick={(event) => {
                if ((event.target as Element).closest("button")) return;
                const moved = Math.hypot(
                  event.clientX - pressed.current.x,
                  event.clientY - pressed.current.y,
                );
                if (moved < DRAG_THRESHOLD) setViewing(index);
              }}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  event.target === event.currentTarget
                ) {
                  // Enter would otherwise submit the product form.
                  event.preventDefault();
                  setViewing(index);
                }
                grip.onKeyDown(event);
              }}
              tabIndex={0}
              aria-label={`Foto ${index + 1} de ${photos.length}`}
              aria-describedby={helpId}
              className={`relative flex min-w-0 flex-col gap-1 rounded-sm ${focus}`}
            >
              {side && (
                <span
                  aria-hidden="true"
                  data-drop-side={side}
                  className={`absolute inset-y-0 w-1 rounded-full bg-blue ${
                    side === "before" ? "-left-1.5" : "-right-1.5"
                  }`}
                />
              )}
              <div
                className={`relative aspect-square overflow-hidden rounded-sm border-2 bg-white ${
                  index === 0 ? "border-navy" : "border-divider"
                } ${dragging === image.id ? "shadow-hard-sm" : ""}`}
              >
                <Image
                  src={image.url}
                  alt={`Foto ${index + 1}`}
                  fill
                  sizes="90px"
                  // A preview is a local file: nothing to optimize.
                  unoptimized={Boolean(image.upload)}
                  draggable={false}
                  className={`object-contain p-0.5 transition-opacity motion-reduce:transition-none ${
                    pending ? "opacity-35" : ""
                  }`}
                />
                {image.upload && <UploadMark status={image.upload.status} />}
                {index === 0 && (
                  <span className="absolute bottom-0 left-0 rounded-tr-sm bg-navy px-1.5 text-[11px] leading-4 font-bold text-white">
                    Principal
                  </span>
                )}
                {!pending && (
                  <ActionHint
                    lines={["Quita la foto del producto al guardar."]}
                  >
                    <button
                      type="button"
                      aria-label={`Borrar la foto ${index + 1}`}
                      onClick={() => onRemove(image.id)}
                      className={`absolute top-0.5 right-0.5 flex size-8 items-center justify-center rounded-sm border-2 bg-white text-navy hover:bg-surface ${focus}`}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button>
                  </ActionHint>
                )}
              </div>
            </li>
          );
        })}
        {hasRoom && (
          <li className="min-w-0">
            <button
              type="button"
              aria-label="Agregar fotos"
              onClick={() => input.current?.click()}
              className={`flex aspect-square w-full items-center justify-center rounded-sm border-2 border-dashed border-line bg-white text-muted hover:border-navy hover:text-navy ${focus}`}
            >
              <ImagePlus aria-hidden="true" className="size-6" />
            </button>
          </li>
        )}
      </ul>
      {viewing !== null && photos.length > 0 && (
        <PhotoViewer
          urls={photos.map((image) => image.url)}
          start={viewing}
          onClose={() => setViewing(null)}
        />
      )}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ACCEPTED_TYPES.join(",")}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // So choosing the same file again fires a change.
          event.target.value = "";
          if (files.length > 0) onAdd(files);
        }}
      />
    </div>
  );
}

function UploadMark({ status }: { status: "waiting" | "uploading" | "ready" }) {
  if (status === "waiting") return <span className="sr-only">En espera</span>;
  if (status === "uploading") {
    return (
      <>
        <LoaderCircle
          aria-hidden="true"
          className="absolute top-1/2 left-1/2 size-6 -translate-1/2 animate-spin text-navy motion-reduce:animate-none"
        />
        <span className="sr-only">Subiendo</span>
      </>
    );
  }
  return (
    <span className="absolute right-1 bottom-1 rounded-full bg-success p-0.5 text-white">
      <Check aria-hidden="true" className="size-3" strokeWidth={3} />
      <span className="sr-only">Lista para guardar</span>
    </span>
  );
}
