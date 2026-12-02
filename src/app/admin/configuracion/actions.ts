"use server";

import { updateTag } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";
import { SITE_SETTINGS_TAG } from "@/settings/siteSettings";

import type { ClientActionResult } from "../actions";
import { validateSettings, type SettingsErrors } from "./validateSettings";

export type SettingsResult = ClientActionResult & { errors?: SettingsErrors };

const NOT_ALLOWED = "No tenés permiso para hacer esto.";
const FAILED =
  "No pudimos guardar los cambios. Probá de nuevo en unos minutos.";
const INVALID = "Revisá los campos marcados.";

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function saveSiteSettings(
  formData: FormData,
): Promise<SettingsResult> {
  // The server action is a public endpoint: the admin check cannot live only in the page that renders the form.
  // RLS lets only an admin update the row too.
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };

  const result = validateSettings({
    email: field(formData, "email"),
    phone: field(formData, "phone"),
    instagram: field(formData, "instagram"),
    minOrderNet: field(formData, "minOrderNet"),
  });
  if (!result.ok) {
    return { ok: false, message: INVALID, errors: result.errors };
  }

  try {
    const supabase = await createSessionClient();
    const { settings } = result;
    // RLS hides the row from a non-admin without raising, so a missing row in the answer means nothing was saved.
    const { data, error } = await supabase
      .from("site_settings")
      .update({
        email: settings.email,
        phone: settings.phone,
        instagram: settings.instagram,
        min_order_net: settings.minOrderNet,
      })
      .eq("id", true)
      .select("id");
    if (error) throw error;
    if (data.length === 0) return { ok: false, message: NOT_ALLOWED };

    updateTag(SITE_SETTINGS_TAG);
    return { ok: true, message: "Guardamos los cambios." };
  } catch (error) {
    const { code } = error as { code?: string };
    console.error("Could not save the site settings", { code });
    return { ok: false, message: FAILED };
  }
}
