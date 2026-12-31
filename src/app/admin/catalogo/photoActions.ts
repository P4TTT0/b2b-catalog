"use server";

import { revalidatePath } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";

import type { CatalogResult } from "./actions";
import { PHOTOS_FULL } from "./photoCount";

const BUCKET = "product-images";

const NOT_ALLOWED = "No tenés permiso para hacer esto.";
const NOT_FOUND = "No encontramos ese producto.";
const FAILED = "No pudimos guardar las fotos. Probá de nuevo en unos minutos.";

const FILE_GONE =
  "Se perdió el archivo de una foto nueva. Borrala y volvé a subirla.";

// A photo of the product; `path` only for a new one, whose file is already in the bucket.
export type PhotoToSave = { id: string; path?: string };

type Client = Awaited<ReturnType<typeof createSessionClient>>;

function errorCode(error: unknown) {
  return (error as { code?: string }).code;
}

// A file left behind is harmless, so a failure is only logged.
async function removeFiles(supabase: Client, paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) {
    console.error("Could not remove the photo files", {
      code: errorCode(error),
    });
  }
}

// Whether every new photo has its file: one that was discarded meanwhile would show broken on the site.
async function filesExist(
  supabase: Client,
  code: string,
  photos: PhotoToSave[],
) {
  const paths = photos.flatMap((photo) => photo.path ?? []);
  if (paths.length === 0) return true;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .list(code, { limit: 1000 });
  if (error) throw error;
  const present = new Set(data.map((file) => `${code}/${file.name}`));
  return paths.every((path) => present.has(path));
}

async function save(
  code: string,
  arrange: (current: string[]) => PhotoToSave[],
  removed: string[],
): Promise<CatalogResult> {
  try {
    const supabase = await createSessionClient();
    const { data: product, error: readError } = await supabase
      .from("products")
      .select("id, product_images(id, position)")
      .eq("code", code)
      .maybeSingle<{
        id: string;
        product_images: { id: string; position: number }[];
      }>();
    if (readError) throw readError;
    if (!product) return { ok: false, message: NOT_FOUND };

    const photos = arrange(
      product.product_images
        .sort((a, b) => a.position - b.position)
        .map((image) => image.id),
    );
    // The files of other products are not this one's to take.
    if (photos.some(({ path }) => path && !path.startsWith(`${code}/`))) {
      return { ok: false, message: FAILED };
    }
    if (!(await filesExist(supabase, code, photos))) {
      return { ok: false, message: FILE_GONE };
    }
    const { data: files, error } = await supabase.rpc("save_product_images", {
      p_product_id: product.id,
      p_ids: photos.map((photo) => photo.id),
      p_paths: photos.map((photo) => photo.path ?? null),
      p_removed: removed,
    });
    // The check on the position: the product would have more photos than it can.
    if (error?.code === "23514") return { ok: false, message: PHOTOS_FULL };
    if (error) throw error;

    // The rows go first: a row without its file is a broken photo.
    await removeFiles(supabase, files as string[]);
    revalidatePath("/admin/catalogo", "layout");
    return { ok: true, message: "Guardamos las fotos." };
  } catch (error) {
    console.error("Could not save the photos", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

// Saves the photos as the panel shows them: the first one is the main photo.
export async function saveProductPhotos(
  code: string,
  photos: PhotoToSave[],
  removed: string[],
): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  if (
    typeof code !== "string" ||
    !Array.isArray(photos) ||
    !Array.isArray(removed)
  ) {
    return { ok: false, message: NOT_FOUND };
  }
  return save(code, () => photos, removed);
}

// Adds new photos after the ones the product has.
export async function appendProductPhotos(
  code: string,
  photos: PhotoToSave[],
): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  if (typeof code !== "string" || !Array.isArray(photos)) {
    return { ok: false, message: NOT_FOUND };
  }
  return save(
    code,
    (current) => [...current.map((id) => ({ id })), ...photos],
    [],
  );
}

// Removes the files of photos that were uploaded and never saved. A file some product uses stays.
export async function discardPhotoFiles(paths: string[]): Promise<void> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin" || !Array.isArray(paths)) return;
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("product_images")
    .select("path")
    .in("path", paths);
  if (error) {
    console.error("Could not check the photo files", {
      code: errorCode(error),
    });
    return;
  }
  const used = new Set(data.map((image) => image.path));
  await removeFiles(
    supabase,
    paths.filter((path) => !used.has(path)),
  );
}
