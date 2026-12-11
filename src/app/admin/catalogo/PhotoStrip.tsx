"use client";

import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import Image from "next/image";
import {
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type DragEvent,
} from "react";

import { ActionHint } from "@/ui/ActionHint";
import { DRAG_THRESHOLD, useReorderDrag } from "@/ui/useReorderDrag";

import { orderedBy } from "./completeOrder";
import { deleteProductImage, reorderProductImages } from "./photoActions";
import { ACCEPTED_TYPES, isAcceptedImage } from "./photoResize";
import { MAX_PHOTOS, uploadPhotos } from "./photoUpload";
import { PhotoViewer } from "./PhotoViewer";
import { useSave } from "./useSave";

const focus = "focus-ring";

type ProductImage = { id: string; url: string };

type Change = { kind: "order"; ids: string[] } | { kind: "remove"; id: string };

function applyChange(images: ProductImage[], change: Change) {
  if (change.kind === "remove") {
    return images.filter((image) => image.id !== change.id);
  }
  return orderedBy(images, change.ids);
}

const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes("Files");

// A photo on its way up: shown at once from the file itself, dimmed, until the server has it.
// `done`: the server has it, and the thumbnail stays until the photo is in the list.
type Upload = { file: File; url: string; done: boolean };

// The product's photos in the order the site shows them: the first one is the main photo. At most five. Photos are
// reordered by dragging one onto another (pointer events, so it works with a finger too), or with the left and right
// arrow keys while a photo has the focus; a click that does not drag, or Enter, opens it large. Image files dropped on
// the strip, or picked with the empty slot, are added.
// Nothing waits for the server: reordering and deleting (one click) show at once and save in the background, and a photo
// being uploaded sits in the strip as a pending thumbnail while the admin keeps working.
export function PhotoStrip({
  code,
  images,
}: {
  code: string;
  images: ProductImage[];
}) {
  const save = useSave();
  const input = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const helpId = useId();
  const [, startTransition] = useTransition();
  const [shown, change] = useOptimistic(images, applyChange);
  const [uploads, setUploads] = useState<Upload[]>([]);
  // The photos the list has had, and how many of the ones that came in no thumbnail has taken the place of yet. A
  // photo can reach the list before or after its upload reports done: each pairs with one done thumbnail either way.
  const [seen, setSeen] = useState(() => ({
    ids: new Set(images.map((image) => image.id)),
    unmatched: 0,
  }));
  // Every object URL made, to free the ones no longer shown and all of them when the strip goes away.
  const urls = useRef(new Set<string>());

  // A photo that is now in the list takes the place of an uploaded thumbnail, so the slot never shows empty in between.
  const fresh = images.filter((image) => !seen.ids.has(image.id)).length;
  const done = uploads.filter((upload) => upload.done).length;
  if (fresh > 0 || images.length < seen.ids.size) {
    setSeen({
      ids: new Set(images.map((image) => image.id)),
      unmatched: seen.unmatched + fresh,
    });
  } else if (uploads.length === 0 && seen.unmatched > 0) {
    // A photo that nobody here was uploading.
    setSeen({ ...seen, unmatched: 0 });
  } else if (seen.unmatched > 0 && done > 0) {
    const take = Math.min(seen.unmatched, done);
    let left = take;
    setUploads(uploads.filter((upload) => !(upload.done && left-- > 0)));
    setSeen({ ...seen, unmatched: seen.unmatched - take });
  }

  useEffect(() => {
    const live = new Set(uploads.map((upload) => upload.url));
    for (const url of urls.current) {
      if (!live.has(url)) {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
      }
    }
  }, [uploads]);
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const [filesOver, setFilesOver] = useState(false);
  // The index of the photo open large, if any.
  const [viewing, setViewing] = useState<number | null>(null);
  // Where the last press started: a click that ends away from it was a drag, which reorders instead of opening.
  const pressed = useRef({ x: 0, y: 0 });

  function reorder(ids: string[]) {
    startTransition(async () => {
      change({ kind: "order", ids });
      await save(() => reorderProductImages(code, ids));
    });
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= shown.length || to === from) return;
    const ids = shown.map((image) => image.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    reorder(ids);
  }

  const { dragging, announcement, itemProps, gripProps, liftStyle, dropSide } =
    useReorderDrag({
      ids: shown.map((image) => image.id),
      axis: "horizontal",
      onMove: move,
    });

  function remove(id: string) {
    startTransition(async () => {
      change({ kind: "remove", id });
      await save(() => deleteProductImage(id));
    });
  }

  function upload(files: File[]) {
    const free = MAX_PHOTOS - shown.length - uploads.length;
    const coming = files
      .filter(isAcceptedImage)
      .slice(0, Math.max(free, 0))
      .map((file) => ({ file, url: URL.createObjectURL(file), done: false }));
    coming.forEach((upload) => urls.current.add(upload.url));
    setUploads((current) => [...current, ...coming]);
    const batch = coming.map((upload) => upload.file);
    // A file that did not go up leaves at once; one that did waits for its photo to arrive.
    const finish = (file: File, uploaded: boolean) =>
      setUploads((current) =>
        uploaded
          ? current.map((upload) =>
              upload.file === file ? { ...upload, done: true } : upload,
            )
          : current.filter((upload) => upload.file !== file),
      );
    void save(() =>
      uploadPhotos(code, files, shown.length + uploads.length, finish),
    ).then(() =>
      // A file the batch never reached (it stopped at a failure) is not left pending.
      setUploads((current) =>
        current.filter((upload) => upload.done || !batch.includes(upload.file)),
      ),
    );
  }

  const empty = MAX_PHOTOS - shown.length - uploads.length;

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
        upload([...event.dataTransfer.files]);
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
      <ul className="grid grid-cols-5 gap-2">
        {shown.map((image, index) => {
          const grip = gripProps(image.id);
          const side = dropSide(image.id);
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
              aria-label={`Foto ${index + 1} de ${shown.length}`}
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
                  draggable={false}
                  className="object-contain p-0.5"
                />
                {index === 0 && (
                  <span className="absolute bottom-0 left-0 rounded-tr-sm bg-navy px-1.5 text-[11px] leading-4 font-bold text-white">
                    Principal
                  </span>
                )}
                <ActionHint
                  lines={["Borra la foto del producto. No se puede deshacer."]}
                >
                  <button
                    type="button"
                    aria-label={`Borrar la foto ${index + 1}`}
                    onClick={() => remove(image.id)}
                    className={`absolute top-0.5 right-0.5 flex size-8 items-center justify-center rounded-sm border-2 bg-white text-navy hover:bg-surface ${focus}`}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </ActionHint>
              </div>
            </li>
          );
        })}
        {uploads.map(({ file, url }) => (
          <li key={url} className="min-w-0">
            <div
              role="img"
              aria-label={`Subiendo ${file.name}`}
              className="relative aspect-square overflow-hidden rounded-sm border-2 border-divider bg-white"
            >
              <Image
                src={url}
                alt=""
                fill
                unoptimized
                sizes="90px"
                className="object-contain p-0.5 opacity-50"
              />
              <LoaderCircle
                aria-hidden="true"
                className="absolute top-1/2 left-1/2 size-6 -translate-1/2 animate-spin text-navy motion-reduce:animate-none"
              />
            </div>
          </li>
        ))}
        {Array.from({ length: empty }, (_, slot) => (
          <li key={`empty-${slot}`} className="min-w-0">
            {slot === 0 ? (
              <button
                type="button"
                aria-label="Agregar fotos"
                onClick={() => input.current?.click()}
                className={`flex aspect-square w-full items-center justify-center rounded-sm border-2 border-dashed border-line bg-white text-muted hover:border-navy hover:text-navy ${focus}`}
              >
                <ImagePlus aria-hidden="true" className="size-6" />
              </button>
            ) : (
              <div className="aspect-square rounded-sm border-2 border-dashed border-divider" />
            )}
          </li>
        ))}
      </ul>
      {viewing !== null && shown.length > 0 && (
        <PhotoViewer
          urls={shown.map((image) => image.url)}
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
          if (files.length > 0) upload(files);
        }}
      />
    </div>
  );
}
