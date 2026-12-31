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

// A save on its way: the photos it leaves (`key`), the ones the server listed when it was sent (`from`), and whether it
// already worked. Until the list catches up, the draft is compared with it and not with the list.
type Sent = { key: string; from: string; landed: boolean };

// The photo changes of a save that failed after the admin moved on, by product code: they come back when the product
// opens again. A later save that works clears them.
const failedDrafts = new Map<string, Draft>();

// The panels open right now, by product code: one that reopened the product before its save failed takes the changes
// back, if it has none of its own.
const openDrafts = new Map<string, (failed: Draft) => boolean>();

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
  const runSave = useSave();
  const [, startTransition] = useTransition();
  const [draft, setDraft] = useState(() => failedDrafts.get(code) ?? EMPTY);
  const [sent, setSent] = useState<Sent | null>(null);

  const photos = photosOf(images, draft);
  const key = keyOf(photos);
  const listed = keyOf(images);
  if (sent) {
    const caughtUp =
      listed === sent.key
        ? sent.landed || listed !== sent.from
        : sent.landed && listed !== sent.from;
    if (caughtUp) setSent(null);
  } else if (key === listed && draft !== EMPTY) {
    // The server has everything: nothing of the draft is left to say.
    setDraft(EMPTY);
  }
  const uploading = photos.some(
    (photo) => photo.upload && photo.upload.status !== "ready",
  );
  const dirty = key !== (sent?.key ?? listed);

  const mounted = useRef(true);
  // The photos some save has carried. Their files are never removed from here: that save may still be running, or be
  // tried again, and a photo without its file is worse than a file without a photo.
  const carried = useRef(new Set<string>());
  const latest = useRef({ draft, dirty, sent });
  useEffect(() => {
    latest.current = { draft, dirty, sent };
  });
  useEffect(() => {
    mounted.current = true;
    failedDrafts.delete(code);
    const take = (failed: Draft) => {
      if (latest.current.draft !== EMPTY || latest.current.sent) return false;
      setDraft(failed);
      return true;
    };
    openDrafts.set(code, take);
    const kept = carried.current;
    return () => {
      mounted.current = false;
      if (openDrafts.get(code) === take) openDrafts.delete(code);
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
  }, [code]);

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

  // Runs in the background, like every save of the catalog: the photos count as saved at once, and a failure makes
  // them unsaved again, here or when the product opens the next time.
  function save(describe: (failure: CatalogResult) => CatalogResult) {
    if (!dirty || uploading) return;
    const sending: Sent = { key, from: listed, landed: false };
    setSent(sending);
    draft.added.forEach((photo) => carried.current.add(photo.id));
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
      if (result.ok) {
        failedDrafts.delete(code);
        // Only the last save sent decides: a newer one carries everything this one did.
        setSent((now) =>
          now === sending ? { ...sending, landed: true } : now,
        );
        if (!mounted.current) freePreviews(draft.added);
        return;
      }
      setSent((now) => (now === sending ? null : now));
      if (!mounted.current && !openDrafts.get(code)?.(draft)) {
        failedDrafts.set(code, draft);
      }
    });
  }

  return { photos, dirty, uploading, add, remove, reorder, save };
}
