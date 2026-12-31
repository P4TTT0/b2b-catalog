"use server";

import { revalidatePath } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";

import type { CatalogResult } from "./actions";
import { BLANK_NAME, DUPLICATE_VARIANT } from "../nameError";

const NOT_ALLOWED = "No tenés permiso para hacer esto.";
const NOT_FOUND = "No encontramos ese producto.";
const FAILED =
  "No pudimos guardar las variantes. Probá de nuevo en unos minutos.";

type VariantToSave = { id: string; name: string; soldOut: boolean };

// Saves the variants as the panel shows them, in that order. Carts that hold a deleted one lose those lines
// (cart_items cascades); sent orders keep theirs. The product's own sold-out state follows by itself (sold_out()).
export async function saveProductVariants(
  code: string,
  variants: VariantToSave[],
  removed: string[],
): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  if (
    typeof code !== "string" ||
    !Array.isArray(variants) ||
    !Array.isArray(removed)
  ) {
    return { ok: false, message: NOT_FOUND };
  }

  try {
    const supabase = await createSessionClient();
    const { data: product, error: readError } = await supabase
      .from("products")
      .select("id")
      .eq("code", code)
      .maybeSingle<{ id: string }>();
    if (readError) throw readError;
    if (!product) return { ok: false, message: NOT_FOUND };

    const { error } = await supabase.rpc("save_product_variants", {
      p_product_id: product.id,
      p_ids: variants.map((variant) => variant.id),
      p_names: variants.map((variant) => String(variant.name).trim()),
      p_sold_out: variants.map((variant) => variant.soldOut === true),
      p_removed: removed,
    });
    if (error?.code === "23505") {
      return { ok: false, message: DUPLICATE_VARIANT };
    }
    if (error?.code === "23514") return { ok: false, message: BLANK_NAME };
    if (error) throw error;

    revalidatePath("/admin/catalogo", "layout");
    return { ok: true, message: "Guardamos las variantes." };
  } catch (error) {
    console.error("Could not save the variants", {
      code: (error as { code?: string }).code,
    });
    return { ok: false, message: FAILED };
  }
}
