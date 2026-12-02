"use server";

import { revalidatePath } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";

import type { CatalogResult } from "./actions";
import { completeOrder } from "./completeOrder";
import { BLANK_NAME, DUPLICATE_VARIANT } from "../nameError";

const NOT_ALLOWED = "No tenés permiso para hacer esto.";
const NOT_FOUND = "No encontramos esa variante.";
const FAILED =
  "No pudimos guardar los cambios. Probá de nuevo en unos minutos.";
const STALE = "Las variantes cambiaron. Recargá la página y probá de nuevo.";

function errorCode(error: unknown) {
  return (error as { code?: string }).code;
}

// A unique violation on the primary key, not on a name.
function isIdClash(error: unknown) {
  return (
    errorCode(error) === "23505" &&
    /_pkey"/.test((error as { message?: string }).message ?? "")
  );
}

function refresh() {
  revalidatePath("/admin/catalogo", "layout");
}

type Client = Awaited<ReturnType<typeof createSessionClient>>;

// Every action is a public endpoint: the admin check cannot live only in the page that renders the editor.
async function adminClient(): Promise<Client | null> {
  const viewer = await getViewer();
  return viewer.kind === "admin" ? await createSessionClient() : null;
}

function nameFailure(error: unknown): CatalogResult {
  const code = errorCode(error);
  console.error("Could not save the variant", { code });
  if (code === "23505") return { ok: false, message: DUPLICATE_VARIANT };
  if (code === "23514") return { ok: false, message: BLANK_NAME };
  return { ok: false, message: FAILED };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Adds a variant at the end of the product's list. The first variant of a product that is sold out starts sold out, so
// adding it does not put the product back on sale. The id comes from the editor, which already shows the variant: the
// actions of one editor run in order, so a rename or a delete of the new variant finds it.
export async function addVariant(
  code: string,
  name: string,
  id: string,
): Promise<CatalogResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (
    typeof code !== "string" ||
    !code ||
    typeof name !== "string" ||
    typeof id !== "string" ||
    !UUID.test(id)
  ) {
    return { ok: false, message: NOT_FOUND };
  }
  if (!name.trim()) return { ok: false, message: BLANK_NAME };

  try {
    const { data: product, error: readError } = await supabase
      .from("products")
      .select("id, is_sold_out, variants(position)")
      .eq("code", code)
      .maybeSingle<{
        id: string;
        is_sold_out: boolean;
        variants: { position: number }[];
      }>();
    if (readError) throw readError;
    if (!product) return { ok: false, message: NOT_FOUND };

    const first = product.variants.length === 0;
    const position = Math.max(0, ...product.variants.map((v) => v.position));
    const { error } = await supabase.from("variants").insert({
      id,
      product_id: product.id,
      name: name.trim(),
      is_sold_out: first && product.is_sold_out,
      position: position + 1,
    });
    if (error) {
      // The id is made by the editor: a clash on it is not the name being taken.
      if (isIdClash(error)) {
        console.error("Could not add the variant", { code: errorCode(error) });
        return { ok: false, message: FAILED };
      }
      return nameFailure(error);
    }

    refresh();
    return { ok: true, message: "Agregamos la variante." };
  } catch (error) {
    console.error("Could not add the variant", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

export async function renameVariant(
  id: string,
  name: string,
): Promise<CatalogResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (typeof id !== "string" || !id || typeof name !== "string") {
    return { ok: false, message: NOT_FOUND };
  }
  if (!name.trim()) return { ok: false, message: BLANK_NAME };

  try {
    const { data, error } = await supabase
      .from("variants")
      .update({ name: name.trim() })
      .eq("id", id)
      .select("id");
    if (error) return nameFailure(error);
    if (data.length === 0) return { ok: false, message: NOT_FOUND };

    refresh();
    return { ok: true, message: "Cambiamos el nombre de la variante." };
  } catch (error) {
    console.error("Could not rename the variant", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

// The product's own sold-out state follows by itself: it is sold out when all its variants are (see sold_out()).
export async function setVariantSoldOut(
  id: string,
  soldOut: boolean,
): Promise<CatalogResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (typeof id !== "string" || !id) return { ok: false, message: NOT_FOUND };

  try {
    const { data, error } = await supabase
      .from("variants")
      .update({ is_sold_out: soldOut === true })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    if (data.length === 0) return { ok: false, message: NOT_FOUND };

    refresh();
    return {
      ok: true,
      message: soldOut
        ? "Marcamos la variante como agotada."
        : "Quitamos el agotado de la variante.",
    };
  } catch (error) {
    console.error("Could not change the variant", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

// Carts that hold the variant lose those lines (cart_items cascades); sent orders keep theirs.
export async function deleteVariant(id: string): Promise<CatalogResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (typeof id !== "string" || !id) return { ok: false, message: NOT_FOUND };

  try {
    const { data, error } = await supabase
      .from("variants")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw error;
    if (data.length === 0) return { ok: false, message: NOT_FOUND };

    refresh();
    return { ok: true, message: "Borramos la variante." };
  } catch (error) {
    console.error("Could not delete the variant", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

// The ids in the order the variants should show.
export async function reorderVariants(
  code: string,
  ids: string[],
): Promise<CatalogResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (typeof code !== "string" || !code || !Array.isArray(ids)) {
    return { ok: false, message: NOT_FOUND };
  }

  try {
    const { data: product, error: readError } = await supabase
      .from("products")
      .select("id")
      .eq("code", code)
      .maybeSingle<{ id: string }>();
    if (readError) throw readError;
    if (!product) return { ok: false, message: NOT_FOUND };

    // The editor does not wait for earlier saves: a variant it still shows may be gone, or one may be new.
    const { data: current, error: readVariantsError } = await supabase
      .from("variants")
      .select("id, position")
      .eq("product_id", product.id);
    if (readVariantsError) throw readVariantsError;

    const { error } = await supabase.rpc("set_variant_order", {
      p_product_id: product.id,
      p_variant_ids: completeOrder(ids, current),
    });
    if (error) {
      console.error("Could not reorder the variants", {
        code: errorCode(error),
      });
      // 23514: the list no longer matches what the database holds.
      return {
        ok: false,
        message: errorCode(error) === "23514" ? STALE : FAILED,
      };
    }
    refresh();
    return { ok: true, message: "Cambiamos el orden de las variantes." };
  } catch (error) {
    console.error("Could not reorder the variants", {
      code: errorCode(error),
    });
    return { ok: false, message: FAILED };
  }
}
