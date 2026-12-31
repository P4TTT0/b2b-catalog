"use client";

import { useEffect, useRef, useState } from "react";

import type { CatalogResult } from "./actions";
import { orderedBy } from "./orderedBy";
import { discardPhotoFiles, saveProductPhotos } from "./photoActions";
import { uploadPhotos } from "./photoUpload";
import { draftMemory, useDraftSave } from "./useDraftSave";
import { useReport } from "./useSave";

export type ProductImage = { id: string; url: string };

// A new photo is shown from the file itself while it waits, goes up and, once ready, until the admin saves.
export type DraftPhoto = ProductImage & {
  upload?: { name: string; status: "waiting" | "uploading" | "ready" };
  path?: string;
};

type Draft = { order: string[]; removed: string[]; added: DraftPhoto[] };

const EMPTY: Draft = { order: [], removed: [], added: [] };

const memory = draftMemory<Draft>();

const keyOf = (photos: ProductImage[]) =>
  photos.map((photo) => photo.id).join();

function photosOf(images: ProductImage[], draft: Draft): DraftPhoto[] {
  const listed = new Set(images.map((image) => image.id));
  return orderedBy<DraftPhoto>(
    [...images, ...draft.added.filter((photo) => !listed.has(photo.id))].filter(
      (photo) => !draft.removed.includes(photo.id),
    ),
    draft.order,
  );
}

const freePreviews = (photos: DraftPhoto[]) =>
  photos.forEach((photo) => URL.revokeObjectURL(photo.url));

// Best effort: a file left in the bucket is harmless.
function discardFiles(paths: (string | undefined)[]) {
  const known = paths.filter((path) => path !== undefined);
  if (known.length > 0) discardPhotoFiles(known).catch(() => {});
}

// The photos of a product while its panel is open: adding, deleting and reordering only change the screen until save().
// The files of the new ones go up meanwhile, so saving is quick; if the admin leaves without saving they are removed.
export function usePhotoDraft(code: string, images: ProductImage[]) {
  const report = useReport();
  const [draft, setDraft] = useState(() => memory.failed.get(code) ?? EMPTY);

  const photos = photosOf(images, draft);
  const { dirty, save: run } = useDraftSave({
    code,
    memory,
    draft,
    empty: EMPTY,
    setDraft,
    key: keyOf(photos),
    listed: keyOf(images),
  });
  const uploading = photos.some(
    (photo) => photo.upload && photo.upload.status !== "ready",
  );
  const mounted = useRef(true);
  // The photos some save has carried. Their files are never removed from here: that save may still be running, or be
  // tried again, and a photo without its file is worse than a file without a photo.
  const carried = useRef(new Set<string>());
  const latest = useRef({ draft, dirty });
  useEffect(() => {
    latest.current = { draft, dirty };
  });
  useEffect(() => {
    mounted.current = true;
    const kept = carried.current;
    return () => {
      mounted.current = false;
      // Later, because React's strict mode unmounts and mounts again at once.
      setTimeout(() => {
        if (mounted.current || !latest.current.dirty) return;
        const dropped = latest.current.draft.added.filter(
          (photo) => !kept.has(photo.id),
        );
        discardFiles(dropped.map((photo) => photo.path));
        freePreviews(dropped);
      });
    };
  }, []);

  // Frees the previews no longer in the draft.
  const previews = useRef<DraftPhoto[]>([]);
  useEffect(() => {
    const kept = new Set(draft.added.map((photo) => photo.id));
    freePreviews(previews.current.filter((photo) => !kept.has(photo.id)));
    previews.current = draft.added;
  }, [draft.added]);

  const status = (id: string, next: "uploading" | "ready", path?: string) =>
    setDraft((current) => ({
      ...current,
      added: current.added.map((photo) =>
        photo.id === id
          ? {
              ...photo,
              path,
              upload: photo.upload && { ...photo.upload, status: next },
            }
          : photo,
      ),
    }));
  const drop = (id: string) =>
    setDraft((current) => ({
      ...current,
      added: current.added.filter((photo) => photo.id !== id),
    }));

  async function add(files: File[]) {
    const { result } = await uploadPhotos(code, files, photos.length, {
      isStopped: () => !mounted.current,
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
        else discardFiles([path]);
      },
      onFailed: drop,
    });
    // What happened to photos the admin already discarded is no news.
    if (mounted.current) report(result);
  }

  function remove(id: string) {
    const added = draft.added.find((photo) => photo.id === id);
    if (added && !carried.current.has(id)) {
      drop(id);
      discardFiles([added.path]);
      return;
    }
    // Also a new photo that a save carried: it may be in the product before the list shows it.
    setDraft((current) => ({
      ...current,
      added: current.added.filter((photo) => photo.id !== id),
      removed: [...current.removed, id],
    }));
  }

  const reorder = (order: string[]) =>
    setDraft((current) => ({ ...current, order }));

  function save(describe: (failure: CatalogResult) => CatalogResult) {
    if (!dirty || uploading) return;
    draft.added.forEach((photo) => carried.current.add(photo.id));
    run(
      () =>
        saveProductPhotos(
          code,
          photos.map(({ id, path }) => ({ id, path })),
          draft.removed,
        ),
      describe,
      () => {
        if (!mounted.current) freePreviews(draft.added);
      },
    );
  }

  return { photos, dirty, uploading, add, remove, reorder, save };
}
