"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import type { CatalogResult } from "./actions";
import { orderedBy } from "./completeOrder";
import { discardPhotoFiles, saveProductPhotos } from "./photoActions";
import { uploadPhotos } from "./photoUpload";
import { useReport, useSave } from "./useSave";

export type ProductImage = { id: string; url: string };

// A new photo is shown from the file itself while it waits, goes up and, once ready, until the admin saves.
export type DraftPhoto = ProductImage & {
  upload?: { name: string; status: "waiting" | "uploading" | "ready" };
  path?: string;
};

type Draft = { order: string[]; removed: string[]; added: DraftPhoto[] };

const EMPTY: Draft = { order: [], removed: [], added: [] };

// The photo changes of a save that failed after the admin moved on, by product code: they come back when the product
// opens again.
const failedDrafts = new Map<string, Draft>();

const keyOf = (photos: ProductImage[]) =>
  photos.map((photo) => photo.id).join();

function photosOf(images: ProductImage[], draft: Draft): DraftPhoto[] {
  const listed = new Set(images.map((image) => image.id));
  return orderedBy<DraftPhoto>(
    [
      ...images.filter((image) => !draft.removed.includes(image.id)),
      ...draft.added.filter((photo) => !listed.has(photo.id)),
    ],
    draft.order,
  );
}

// Best effort: a file left in the bucket is harmless.
function discard(photos: DraftPhoto[]) {
  const paths = photos.flatMap((photo) => photo.path ?? []);
  if (paths.length > 0) discardPhotoFiles(paths).catch(() => {});
}

// The photos of a product while its panel is open: adding, deleting and reordering only change the screen until save().
// The files of the new ones go up meanwhile, so saving is quick; if the admin leaves without saving they are removed.
export function usePhotoDraft(code: string, images: ProductImage[]) {
  const report = useReport();
  const runSave = useSave();
  const [, startTransition] = useTransition();
  const [draft, setDraft] = useState(() => failedDrafts.get(code) ?? EMPTY);
  // The photos as they were last sent to save: they count as saved unless the save fails.
  const [sent, setSent] = useState<string | null>(null);

  const photos = photosOf(images, draft);
  const key = keyOf(photos);
  const saved = key === keyOf(images);
  // The server has everything: nothing of the draft is left to say.
  if (saved && draft !== EMPTY) setDraft(EMPTY);
  const uploading = photos.some(
    (photo) => photo.upload && photo.upload.status !== "ready",
  );
  const dirty = !saved && key !== sent;

  const mounted = useRef(true);
  const latest = useRef({ draft, dirty });
  useEffect(() => {
    latest.current = { draft, dirty };
  });
  useEffect(() => {
    mounted.current = true;
    failedDrafts.delete(code);
    return () => {
      mounted.current = false;
      // Later, because React's strict mode unmounts and mounts again at once.
      setTimeout(() => {
        if (mounted.current || !latest.current.dirty) return;
        const { added } = latest.current.draft;
        discard(added);
        added.forEach((photo) => URL.revokeObjectURL(photo.url));
      });
    };
  }, [code]);

  // Frees the previews no longer in the draft.
  const previews = useRef<DraftPhoto[]>([]);
  useEffect(() => {
    const kept = new Set(draft.added.map((photo) => photo.id));
    for (const photo of previews.current) {
      if (!kept.has(photo.id)) URL.revokeObjectURL(photo.url);
    }
    previews.current = draft.added;
  }, [draft.added]);

  const change = (id: string, patch: (photo: DraftPhoto) => DraftPhoto) =>
    setDraft((current) => ({
      ...current,
      added: current.added.map((photo) =>
        photo.id === id ? patch(photo) : photo,
      ),
    }));
  const status = (id: string, next: "uploading" | "ready", path?: string) =>
    change(id, (photo) => ({
      ...photo,
      path,
      upload: photo.upload && { ...photo.upload, status: next },
    }));
  const drop = (id: string) =>
    setDraft((current) => ({
      ...current,
      added: current.added.filter((photo) => photo.id !== id),
    }));

  async function add(files: File[]) {
    const { result } = await uploadPhotos(code, files, photos.length, {
      onQueued: (queue) => {
        const coming = queue.map(({ id, file }): DraftPhoto => ({
          id,
          url: URL.createObjectURL(file),
          upload: { name: file.name, status: "waiting" },
        }));
        setDraft((current) => ({
          ...current,
          added: [...current.added, ...coming],
        }));
      },
      onUploading: (id) => status(id, "uploading"),
      onDone: (id, path) => {
        if (mounted.current) status(id, "ready", path);
        else discardPhotoFiles([path]).catch(() => {});
      },
      onFailed: drop,
    });
    report(result);
  }

  function remove(id: string) {
    const added = draft.added.find((photo) => photo.id === id);
    const listed = images.some((image) => image.id === id);
    if (added) drop(id);
    if (listed) {
      setDraft((current) => ({
        ...current,
        removed: [...current.removed, id],
      }));
    } else if (added) discard([added]);
  }

  const reorder = (order: string[]) =>
    setDraft((current) => ({ ...current, order }));

  // Runs in the background, like every save of the catalog: the photos count as saved at once, and a failure makes
  // them unsaved again, here or when the product opens the next time.
  function save(describe: (failure: CatalogResult) => CatalogResult) {
    if (!dirty || uploading) return;
    setSent(key);
    startTransition(async () => {
      const result = await runSave(
        () =>
          saveProductPhotos(
            code,
            photos.map(({ id, path }) => ({ id, path })),
            draft.removed,
          ),
        describe,
      );
      if (result.ok) return;
      if (mounted.current) {
        setSent((current) => (current === key ? null : current));
      } else failedDrafts.set(code, draft);
    });
  }

  return { photos, dirty, uploading, add, remove, reorder, save };
}
