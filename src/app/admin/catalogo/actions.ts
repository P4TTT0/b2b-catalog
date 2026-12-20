"use server";

import { revalidatePath } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";

import type { ClientActionResult } from "../actions";
import { validateProduct, type ProductErrors } from "./validateProduct";

export type CatalogResult = ClientActionResult & { errors?: ProductErrors };

const NOT_ALLOWED = "No tenés permiso para hacer esto.";
const NOT_FOUND = "No encontramos ese producto.";
const FAILED =
  "No pudimos guardar los cambios. Probá de nuevo en unos minutos.";
const NO_CATEGORY = "Esa categoría ya no existe. Recargá la página.";
const INVALID = "Revisá los campos marcados.";
// Only the code is logged: an error message can carry row data.
function errorCode(error: unknown) {
  return (error as { code?: string }).code;
}

// Every action ends here: the table, the drawer and the public pages all read what changed.
function refresh() {
  revalidatePath("/admin/catalogo", "layout");
}

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

// Marks a product sold out, or available again, with its variants. All or none (one database function).
export async function setSoldOut(
  code: string,
  soldOut: boolean,
): Promise<CatalogResult> {
  // The server action is a public endpoint: the admin check cannot live only in the page that renders the switch.
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  if (typeof code !== "string" || !code) {
    return { ok: false, message: NOT_FOUND };
  }

  try {
    const supabase = await createSessionClient();
    const { data, error } = await supabase.rpc("set_sold_out", {
      p_code: code,
      p_sold_out: soldOut,
    });
    if (error) throw error;
    // RLS hides the row from a non-admin without raising, so false means nothing was saved.
    refresh();
    if (!data) return { ok: false, message: NOT_FOUND };
    return {
      ok: true,
      message: soldOut
        ? "Marcamos el producto como agotado."
        : "Quitamos el agotado del producto.",
    };
  } catch (error) {
    console.error("Could not change the sold-out state", {
      code: errorCode(error),
    });
    return { ok: false, message: FAILED };
  }
}

type CurrentProduct = {
  id: string;
  sold_out: boolean;
  product_prices: {
    price: number;
    sale_price: number | null;
    sale_until: string | null;
  } | null;
};

// The drawer's form: the fields the admin owns. The list price and the name come from Ventas 32 and are not here.
export async function saveProduct(formData: FormData): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };

  const code = field(formData, "code");
  if (!code) return { ok: false, message: NOT_FOUND };

  try {
    const supabase = await createSessionClient();
    const { data: current, error: readError } = await supabase
      .from("products")
      .select("id, sold_out, product_prices(price, sale_price, sale_until)")
      .eq("code", code)
      .maybeSingle<CurrentProduct>();
    if (readError) throw readError;
    if (!current) return { ok: false, message: NOT_FOUND };

    const prices = current.product_prices;
    // The form shows whole pesos: a sale price that already has cents and was not touched must not be rewritten.
    const savedPrice = prices?.sale_price
      ? String(Math.round(prices.sale_price))
      : "";
    const typedPrice = field(formData, "salePrice").trim();
    const priceChanged = typedPrice !== savedPrice;
    // An offer without a price has no end date. Compared with what is stored, to write the expiry only when it changed.
    const typedUntil = typedPrice ? field(formData, "saleUntil").trim() : "";
    const savedUntil = prices?.sale_until ?? "";
    const untilChanged = typedUntil !== savedUntil;

    const result = validateProduct(
      {
        displayName: field(formData, "displayName"),
        description: field(formData, "description"),
        minQuantity: field(formData, "minQuantity"),
        step: field(formData, "step"),
        salePrice: priceChanged ? typedPrice : "",
        newUntil: field(formData, "newUntil"),
        saleUntil: typedUntil,
        categoryId: field(formData, "categoryId"),
      },
      { listPrice: prices?.price ?? null },
    );
    if (!result.ok) {
      return { ok: false, message: INVALID, errors: result.errors };
    }
    const { product } = result;

    // One database function writes the fields, the sold-out state and the sale price, so a failing write undoes the
    // others. The flag and the variants move together there. A product with variants sends no flag: its variants
    // decide, and they are saved on their own. Only a changed flag, price or offer end is sent.
    const flag = field(formData, "soldOut");
    const soldOut = flag === "true";
    const { data: saved, error } = await supabase.rpc("save_product", {
      p_code: code,
      p_display_name: product.displayName,
      p_description: product.description,
      p_min_quantity: product.minQuantity,
      p_step: product.step,
      p_new_until: product.newUntil,
      p_category_id: product.categoryId,
      p_sold_out: flag !== "" && soldOut !== current.sold_out ? soldOut : null,
      p_set_sale_price: priceChanged,
      p_sale_price: priceChanged ? product.salePrice : null,
      p_set_sale_until: untilChanged,
      p_sale_until: untilChanged ? product.saleUntil : null,
    });
    if (error) throw error;
    // RLS hides the row from a non-admin without raising, so false means nothing was saved.
    if (!saved) return { ok: false, message: NOT_ALLOWED };

    refresh();
    return { ok: true, message: `Guardamos el producto ${code}.` };
  } catch (error) {
    const dbCode = errorCode(error);
    console.error("Could not save the product", { code: dbCode });
    // A check the validator did not foresee (such as a sale price that is no longer under a changed list price).
    if (dbCode === "23503") return { ok: false, message: NO_CATEGORY };
    return { ok: false, message: dbCode === "23514" ? INVALID : FAILED };
  }
}

// Clears the "for review" mark: the admin looked at the product after Ventas 32 renamed it.
export async function markReviewed(code: string): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  if (typeof code !== "string" || !code) {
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

    const { error } = await supabase
      .from("product_reviews")
      .delete()
      .eq("product_id", product.id);
    if (error) throw error;

    refresh();
    return { ok: true, message: `Marcamos el producto ${code} como revisado.` };
  } catch (error) {
    console.error("Could not clear the review mark", {
      code: errorCode(error),
    });
    return { ok: false, message: FAILED };
  }
}

// The most products one bulk action takes: a page of the table.
const MAX_BULK = 100;

// What a bulk action needs from the caller: a non-empty list of codes, deduplicated.
function codesFrom(codes: unknown) {
  if (!Array.isArray(codes)) return null;
  if (!codes.every((code) => typeof code === "string" && code)) return null;
  const unique = [...new Set<string>(codes)];
  return unique.length > 0 && unique.length <= MAX_BULK ? unique : null;
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

// Files the products under a category, or a subcategory, in one statement.
export async function assignCategory(
  codes: string[],
  categoryId: string,
): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  const list = codesFrom(codes);
  if (!list || typeof categoryId !== "string" || !categoryId) {
    return { ok: false, message: NOT_FOUND };
  }

  try {
    const supabase = await createSessionClient();
    const { data, error } = await supabase
      .from("products")
      .update({ category_id: categoryId })
      .in("code", list)
      .select("id");
    if (error) throw error;
    // RLS hides the rows from a non-admin without raising, so no rows in the answer means nothing was saved.
    if (data.length === 0) return { ok: false, message: NOT_FOUND };
    refresh();
    return {
      ok: true,
      message: `Asignamos la categoría a ${plural(data.length, "producto", "productos")}.`,
    };
  } catch (error) {
    const dbCode = errorCode(error);
    console.error("Could not assign the category", { code: dbCode });
    if (dbCode === "23503") return { ok: false, message: NO_CATEGORY };
    return { ok: false, message: FAILED };
  }
}

type WithVariants = { id: string; code: string; variants: { id: string }[] };

// Marks the products sold out. A product with variants is skipped: sold out is the variants' decision, and the
// notice says how many were left out.
export async function markSoldOut(codes: string[]): Promise<CatalogResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };
  const list = codesFrom(codes);
  if (!list) return { ok: false, message: NOT_FOUND };

  try {
    const supabase = await createSessionClient();
    const { data: found, error: readError } = await supabase
      .from("products")
      .select("id, code, variants(id)")
      .in("code", list)
      .overrideTypes<WithVariants[], { merge: false }>();
    if (readError) throw readError;
    if (found.length === 0) return { ok: false, message: NOT_FOUND };

    const plain = found.filter((product) => product.variants.length === 0);
    const skipped = found.length - plain.length;
    let marked = 0;
    if (plain.length > 0) {
      const { data, error } = await supabase
        .from("products")
        .update({ is_sold_out: true })
        .in(
          "id",
          plain.map((product) => product.id),
        )
        .select("id");
      if (error) throw error;
      if (data.length === 0) return { ok: false, message: NOT_ALLOWED };
      marked = data.length;
    }
    refresh();

    const skippedNotice = `${plural(skipped, "producto con variantes no se marcó", "productos con variantes no se marcaron")}: se marcan desde sus variantes.`;
    if (marked === 0)
      return { ok: true, warning: true, message: skippedNotice };
    const done = `Marcamos como agotados ${plural(marked, "producto", "productos")}.`;
    return skipped > 0
      ? { ok: true, warning: true, message: `${done} ${skippedNotice}` }
      : { ok: true, message: done };
  } catch (error) {
    console.error("Could not mark the products sold out", {
      code: errorCode(error),
    });
    return { ok: false, message: FAILED };
  }
}
