"use server";

import { revalidatePath } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";
import { isCategoryAccent, isCategoryIcon } from "@/catalog/categoryStyle";

import type { ClientActionResult } from "../../actions";
import { BLANK_NAME } from "../../nameError";
import { categorySlug, slugAttempt } from "../categorySlug";

const NOT_ALLOWED = "No tenés permiso para hacer esto.";
const NOT_FOUND = "No encontramos esa categoría.";
const FAILED =
  "No pudimos guardar los cambios. Probá de nuevo en unos minutos.";
const IN_USE = "No se puede borrar: tiene subcategorías o productos.";
const STALE = "Las categorías cambiaron. Recargá la página y probá de nuevo.";
// How many slugs to try (name, name-2, ...) before giving up.
const SLUG_ATTEMPTS = 20;

function errorCode(error: unknown) {
  return (error as { code?: string } | null)?.code;
}

// The public pages read the tree on every request, so only the admin's pages need refreshing.
function refresh() {
  revalidatePath("/admin/catalogo", "layout");
}

type Client = Awaited<ReturnType<typeof createSessionClient>>;

// Every action is a public endpoint: the admin check cannot live only in the page that renders the tree.
async function adminClient(): Promise<Client | null> {
  const viewer = await getViewer();
  return viewer.kind === "admin" ? await createSessionClient() : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Creates a category at the end of its level. The slug comes from the name, with -2, -3 when it is taken. The id comes
// from the tree, which already shows the category: the actions of one tree run in order, so a rename or a delete of
// the new category finds it.
export async function createCategory(
  name: string,
  parentId: string | null,
  id: string,
): Promise<ClientActionResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (typeof name !== "string" || !name.trim()) {
    return { ok: false, message: BLANK_NAME };
  }
  if (
    (parentId !== null && typeof parentId !== "string") ||
    typeof id !== "string" ||
    !UUID.test(id)
  ) {
    return { ok: false, message: NOT_FOUND };
  }

  try {
    let level = supabase.from("categories").select("position");
    level = parentId
      ? level.eq("parent_id", parentId)
      : level.is("parent_id", null);
    const { data: siblings, error: readError } = await level;
    if (readError) throw readError;
    const position = Math.max(0, ...siblings.map((c) => c.position)) + 1;

    const base = categorySlug(name);
    for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt++) {
      const { error } = await supabase.from("categories").insert({
        id,
        name: name.trim(),
        slug: slugAttempt(base, attempt),
        parent_id: parentId,
        position,
      });
      // The slug is the only unique value besides the id the tree made: try the next slug, unless the id is what clashed.
      if (errorCode(error) === "23505") {
        if (/_pkey"/.test((error as { message?: string }).message ?? "")) {
          return { ok: false, message: FAILED };
        }
        continue;
      }
      if (error) throw error;
      refresh();
      return { ok: true, message: `Creamos la categoría ${name.trim()}.` };
    }
    return { ok: false, message: FAILED };
  } catch (error) {
    console.error("Could not create the category", { code: errorCode(error) });
    // The parent is gone, or is itself a subcategory.
    return { ok: false, message: FAILED };
  }
}

// The slug stays as it was: links and bookmarks keep working.
export async function renameCategory(
  id: string,
  name: string,
): Promise<ClientActionResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (typeof id !== "string" || !id || typeof name !== "string") {
    return { ok: false, message: NOT_FOUND };
  }
  if (!name.trim()) return { ok: false, message: BLANK_NAME };

  try {
    const { data, error } = await supabase
      .from("categories")
      .update({ name: name.trim() })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    if (data.length === 0) return { ok: false, message: NOT_FOUND };

    refresh();
    return { ok: true, message: "Cambiamos el nombre de la categoría." };
  } catch (error) {
    console.error("Could not rename the category", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

// The icon and color of a top-level category: one or both, from the closed lists of the catalog (the database checks
// them too). Subcategories have none, so the update only matches top-level rows.
export async function setCategoryStyle(
  id: string,
  style: { icon?: string; accent?: string },
): Promise<ClientActionResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (typeof id !== "string" || !id || !style || typeof style !== "object") {
    return { ok: false, message: NOT_FOUND };
  }
  const { icon, accent } = style;
  if (
    (icon === undefined && accent === undefined) ||
    (icon !== undefined && !isCategoryIcon(icon)) ||
    (accent !== undefined && !isCategoryAccent(accent))
  ) {
    return { ok: false, message: FAILED };
  }

  try {
    const { data, error } = await supabase
      .from("categories")
      .update({ ...(icon && { icon }), ...(accent && { accent }) })
      .eq("id", id)
      .is("parent_id", null)
      .select("id");
    if (error) throw error;
    if (data.length === 0) return { ok: false, message: NOT_FOUND };

    refresh();
    return { ok: true, message: "Cambiamos el estilo de la categoría." };
  } catch (error) {
    console.error("Could not style the category", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

// The database refuses it while the category has subcategories or products (restrict keys): one message.
export async function deleteCategory(id: string): Promise<ClientActionResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (typeof id !== "string" || !id) return { ok: false, message: NOT_FOUND };

  try {
    const { data, error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) {
      if (errorCode(error) === "23503") return { ok: false, message: IN_USE };
      throw error;
    }
    if (data.length === 0) return { ok: false, message: NOT_FOUND };

    refresh();
    return { ok: true, message: "Borramos la categoría." };
  } catch (error) {
    console.error("Could not delete the category", { code: errorCode(error) });
    return { ok: false, message: FAILED };
  }
}

// The ids of one level in the order they should show: the top level when parentId is null.
export async function reorderCategories(
  parentId: string | null,
  ids: string[],
): Promise<ClientActionResult> {
  const supabase = await adminClient();
  if (!supabase) return { ok: false, message: NOT_ALLOWED };
  if (
    (parentId !== null && typeof parentId !== "string") ||
    !Array.isArray(ids)
  ) {
    return { ok: false, message: NOT_FOUND };
  }

  try {
    const { error } = await supabase.rpc("set_category_order", {
      p_parent_id: parentId,
      p_category_ids: ids,
    });
    if (error) {
      console.error("Could not reorder the categories", {
        code: errorCode(error),
      });
      // 23514: the list no longer matches what the database holds.
      return {
        ok: false,
        message: errorCode(error) === "23514" ? STALE : FAILED,
      };
    }
    refresh();
    return { ok: true, message: "Cambiamos el orden de las categorías." };
  } catch (error) {
    console.error("Could not reorder the categories", {
      code: errorCode(error),
    });
    return { ok: false, message: FAILED };
  }
}
