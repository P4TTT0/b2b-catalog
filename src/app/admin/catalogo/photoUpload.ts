import type { ClientActionResult } from "../actions";
import { addProductImage } from "./photoActions";
import { isAcceptedImage, resizeToJpeg } from "./photoResize";

export const MAX_PHOTOS = 5;

const plural = (count: number) => (count === 1 ? "1 foto" : `${count} fotos`);

// Uploads the image files dropped or picked for a product, one after the other (each takes the next free position).
// It stops at the five-photo limit and says so. One result for the whole batch, for a single notice.
export async function uploadPhotos(
  code: string,
  files: File[],
  currentCount: number,
  // Called with each file once it is done, and whether it went up.
  onFileDone?: (file: File, uploaded: boolean) => void,
): Promise<ClientActionResult> {
  const images = files.filter(isAcceptedImage);
  if (images.length === 0) {
    return { ok: false, message: "Elegí fotos en formato JPG, PNG o WebP." };
  }
  const free = MAX_PHOTOS - currentCount;
  if (free <= 0) {
    return {
      ok: false,
      message: "Este producto ya tiene 5 fotos. Borrá una para agregar otra.",
    };
  }

  let added = 0;
  let failure: string | null = null;
  for (const file of images.slice(0, free)) {
    let uploaded = false;
    try {
      const data = new FormData();
      data.set("file", await resizeToJpeg(file), "photo.jpg");
      const result = await addProductImage(code, data);
      if (!result.ok) {
        failure = result.message;
        break;
      }
      added++;
      uploaded = true;
    } catch {
      failure = `No pudimos leer la foto ${file.name}.`;
      break;
    } finally {
      onFileDone?.(file, uploaded);
    }
  }

  const skipped = images.length > free;
  if (failure) {
    return {
      ok: false,
      message: added > 0 ? `Subimos ${plural(added)}. ${failure}` : failure,
    };
  }
  return {
    ok: true,
    ...(skipped && { warning: true }),
    message: skipped
      ? `Subimos ${plural(added)}. Son 5 como máximo: las demás quedaron afuera.`
      : `Subimos ${plural(added)}.`,
  };
}
