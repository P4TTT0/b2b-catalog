"use server";

import { revalidatePath } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";

import type { CatalogResult } from "./actions";
import { completeOrder } from "./completeOrder";

const BUCKET = "product-images";
const MAX_PHOTOS = 5;
// The bucket takes 1 MiB; the browser aims lower, so this only stops a request that skipped the resize.
const MAX_IMAGE_BYTES = 1_000_000;

const NOT_ALLOWED = "No tenés permiso para hacer esto.";
const NOT_FOUND = "No encontramos ese producto.";
const FAILED = "No pudimos guardar la foto. Probá de nuevo en unos minutos.";
const FULL = "Este producto ya tiene 5 fotos. Borrá una para agregar otra.";
const NOT_JPEG = "La foto tiene que ser un JPG.";
const TOO_BIG = "La foto pesa demasiado.";

function errorCode(error: unknown) {
  return (error as { code?: string }).code;
}

function refresh() {
  revalidatePath("/admin/catalogo", "layout");
}

async function productId(
  supabase: Awaited<ReturnType<typeof createSessionClient>>,
  code: string,
) {
  const { data, error } = await supabase
    .from("products")
    .select("id")
    .eq("code", code)
    .maybeSingle<{ id: string }>();
  if (error) throw error;
  return data?.id ?? null;
}

// Adds one photo, already resized by the browser, in the lowest free position. The file goes up first and the row
// after it; if the row fails the file is removed, so no object is left without a row.
export async function addProductImage(
  code: string,
  formData: FormData,
): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  if (typeof code !== "string" || !code) {
    return { ok: false, message: NOT_FOUND };
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.type !== "image/jpeg") {
    return { ok: false, message: NOT_JPEG };
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return { ok: false, message: TOO_BIG };
  }

  let uploaded: string | null = null;
  const supabase = await createSessionClient();
  try {
    const id = await productId(supabase, code);
    if (!id) return { ok: false, message: NOT_FOUND };

    const { data: taken, error: listError } = await supabase
      .from("product_images")
      .select("position")
      .eq("product_id", id);
    if (listError) throw listError;
    const used = new Set(taken.map((image) => image.position));
    const position = Array.from(
      { length: MAX_PHOTOS },
      (_, index) => index + 1,
    ).find((free) => !used.has(free));
    if (!position) return { ok: false, message: FULL };

    const path = `${code}/${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: "image/jpeg" });
    if (uploadError) throw uploadError;
    uploaded = path;

    const { error: insertError } = await supabase
      .from("product_images")
      .insert({ product_id: id, path, position });
    if (insertError) throw insertError;

    refresh();
    return { ok: true, message: "Subimos la foto." };
  } catch (error) {
    console.error("Could not add the photo", { code: errorCode(error) });
    if (uploaded) await supabase.storage.from(BUCKET).remove([uploaded]);
    return { ok: false, message: FAILED };
  }
}

// Deletes the row first, then the file: a file left behind is harmless, a row without its file is a broken photo.
export async function deleteProductImage(id: string): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  if (typeof id !== "string" || !id) {
    return { ok: false, message: NOT_FOUND };
  }

  try {
    const supabase = await createSessionClient();
    const { data, error } = await supabase
      .from("product_images")
      .delete()
      .eq("id", id)
      .select("path");
    if (error) throw error;
    if (data.length === 0) return { ok: false, message: NOT_FOUND };

    const { error: removeError } = await supabase.storage
      .from(BUCKET)
      .remove([data[0].path]);
    if (removeError) {
      console.error("Could not remove the photo file", {
        code: errorCode(removeError),
      });
    }
    refresh();
    return { ok: true, message: "Borramos la foto." };
  } catch (error) {
    console.error("Could not delete the photo", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

// Sets the order of the photos of a product: the ids in the order they should show, the first one is the main photo.
export async function reorderProductImages(
  code: string,
  ids: string[],
): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  if (typeof code !== "string" || !code || !Array.isArray(ids)) {
    return { ok: false, message: NOT_FOUND };
  }

  try {
    const supabase = await createSessionClient();
    const id = await productId(supabase, code);
    if (!id) return { ok: false, message: NOT_FOUND };

    // The panel does not wait for an upload to finish before it lets the admin reorder: photos that arrived since
    // the list was made go last, and the ones that are gone are dropped.
    const { data: current, error: readError } = await supabase
      .from("product_images")
      .select("id, position")
      .eq("product_id", id);
    if (readError) throw readError;
    const { error } = await supabase.rpc("set_product_image_order", {
      p_product_id: id,
      p_image_ids: completeOrder(ids, current),
    });
    if (error) throw error;
    refresh();
    return { ok: true, message: "Cambiamos el orden de las fotos." };
  } catch (error) {
    console.error("Could not reorder the photos", { code: errorCode(error) });
    return {
      ok: false,
      message: "Las fotos cambiaron. Recargá la página y probá de nuevo.",
    };
  }
}
