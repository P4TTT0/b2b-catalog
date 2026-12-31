import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";

const BUCKET = "product-images";
// The bucket takes 1 MiB; the browser aims lower, so this only stops a request that skipped the resize.
const MAX_IMAGE_BYTES = 1_000_000;

export type StageResult =
  { ok: true; path: string } | { ok: false; message: string };

const refused = (message: string): StageResult => ({ ok: false, message });

// Puts a photo, already resized by the browser, in the bucket. The product does not have it until the admin saves
// (saveProductPhotos), so that save does not wait for the files.
export async function stagePhoto(formData: FormData): Promise<StageResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") {
    return refused("No tenés permiso para hacer esto.");
  }
  const code = formData.get("code");
  const file = formData.get("file");
  if (typeof code !== "string" || !code) {
    return refused("No encontramos ese producto.");
  }
  if (!(file instanceof File) || file.type !== "image/jpeg") {
    return refused("La foto tiene que ser un JPG.");
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return refused("La foto pesa demasiado.");
  }

  try {
    const supabase = await createSessionClient();
    const { data: product, error } = await supabase
      .from("products")
      .select("id")
      .eq("code", code)
      .maybeSingle<{ id: string }>();
    if (error) throw error;
    if (!product) return refused("No encontramos ese producto.");

    const path = `${code}/${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: "image/jpeg" });
    if (uploadError) throw uploadError;
    return { ok: true, path };
  } catch (error) {
    console.error("Could not upload the photo", {
      code: (error as { code?: string }).code,
    });
    return refused("No pudimos subir la foto. Probá de nuevo en unos minutos.");
  }
}
