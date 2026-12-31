import type { ClientActionResult } from "../actions";
import {
  appendProductPhotos,
  discardPhotoFiles,
  type PhotoToSave,
} from "./photoActions";
import { MAX_PHOTOS, photoCount, PHOTOS_FULL } from "./photoCount";
import { isAcceptedImage, resizeToJpeg } from "./photoResize";
import { NETWORK_FAILURE, settle } from "./settle";
import type { StageResult } from "./stagePhoto";

const PARALLEL = 5;

export type PhotoToUpload = { id: string; file: File };

// What the screen follows while a batch goes up: the photos it will send, at once, and what happens to each one.
// `path` is where the file of a finished one is. A photo the batch never sent, after a failure, fails too.
export type UploadProgress = {
  // Nobody waits for the batch any more: the photos still queued are not sent.
  isStopped: () => boolean;
  onQueued: (photos: PhotoToUpload[]) => void;
  onUploading: (id: string) => void;
  onDone: (id: string, path: string) => void;
  onFailed: (id: string) => void;
};

async function send(
  code: string,
  file: File,
): Promise<StageResult | { ok: false; message: string }> {
  const data = new FormData();
  data.set("code", code);
  try {
    data.set("file", await resizeToJpeg(file), "photo.jpg");
  } catch {
    return { ok: false, message: `No pudimos leer la foto ${file.name}.` };
  }
  try {
    const response = await fetch("/admin/catalogo/fotos", {
      method: "POST",
      body: data,
    });
    // An error page instead of an answer counts as not reaching the server.
    if (response.ok) return await response.json();
  } catch {
    // No connection.
  }
  return { ok: false, message: NETWORK_FAILURE.message };
}

// Uploads the files of the images dropped or picked for a product, a few at a time, without adding them to it. It stops
// at the photo limit and says so. A failure lets the ones on their way finish and sends no more. One result for the
// whole batch, for a single notice, and the photos that went up, in the order they were picked.
export async function uploadPhotos(
  code: string,
  files: File[],
  currentCount: number,
  progress?: UploadProgress,
): Promise<{ result: ClientActionResult; photos: PhotoToSave[] }> {
  const refused = (message: string) => ({
    result: { ok: false, message },
    photos: [],
  });
  const images = files.filter(isAcceptedImage);
  if (images.length === 0) {
    return refused("Elegí fotos en formato JPG, PNG o WebP.");
  }
  const free = MAX_PHOTOS - currentCount;
  if (free <= 0) return refused(PHOTOS_FULL);

  const queue = images
    .slice(0, free)
    .map((file) => ({ id: crypto.randomUUID(), file }));
  progress?.onQueued(queue);

  const paths = new Map<string, string>();
  const waiting = [...queue];
  let failure: string | null = null;
  async function work() {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      if (failure || progress?.isStopped()) {
        progress?.onFailed(next.id);
        continue;
      }
      progress?.onUploading(next.id);
      const answer = await send(code, next.file);
      if (answer.ok) {
        paths.set(next.id, answer.path);
        progress?.onDone(next.id, answer.path);
      } else {
        failure ??= answer.message;
        progress?.onFailed(next.id);
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, work));

  const photos = queue.flatMap(({ id }) => {
    const path = paths.get(id);
    return path ? [{ id, path }] : [];
  });
  const uploaded = `Subimos ${photoCount(photos.length)}.`;
  if (failure) {
    return {
      result: {
        ok: false,
        message: photos.length > 0 ? `${uploaded} ${failure}` : failure,
      },
      photos,
    };
  }
  const skipped = images.length > free;
  return {
    result: {
      ok: true,
      ...(skipped && { warning: true }),
      message: skipped
        ? `${uploaded} Son ${MAX_PHOTOS} como máximo: las demás quedaron afuera.`
        : uploaded,
    },
    photos,
  };
}

// Uploads and saves at once: for a drop on a row of the table, which has no Guardar.
export async function addPhotos(
  code: string,
  files: File[],
  currentCount: number,
): Promise<ClientActionResult> {
  const { result, photos } = await uploadPhotos(code, files, currentCount);
  if (photos.length === 0) return result;
  const saved = await settle(() => appendProductPhotos(code, photos));
  // Without an answer the photos may be saved after all: their files stay.
  if (saved.ok || saved === NETWORK_FAILURE) return saved.ok ? result : saved;
  void settle(async () => {
    await discardPhotoFiles(photos.flatMap(({ path }) => path ?? []));
    return saved;
  });
  return saved;
}
