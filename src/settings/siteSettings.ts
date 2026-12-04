import { cacheTag, io } from "next/cache";

import { createAnonClient } from "@/auth/anonClient";

export const SITE_SETTINGS_TAG = "site-settings";

export type SiteSettings = {
  email: string;
  phone: string;
  // Compared with the order's net total, without IVA.
  minOrderNet: number;
  // The username only: the link is built with instagramUrl.
  instagram: string | null;
};

type SiteSettingsRow = {
  email: string;
  phone: string;
  min_order_net: number;
  instagram: string | null;
};

export function instagramUrl(username: string) {
  return `https://www.instagram.com/${username}/`;
}

// The phone is free text and always an Argentine mobile with WhatsApp ("11 5555 0000", "011 5555-0000",
// "+54 9 11 5555 0000"). wa.me wants the international form: 54, 9 for mobiles, then the area code without its 0.
// Null when the phone has no number left, so no link leads to an empty chat.
export function whatsappUrl(phone: string) {
  const national = phone
    .replace(/\D/g, "")
    .replace(/^549?/, "")
    .replace(/^0/, "");
  return national ? `https://wa.me/549${national}` : null;
}

// Public (anon) read, server only. io() keeps it out of prerendering, so the build needs neither the database nor its
// env vars. The result is cached until the admin saves (SITE_SETTINGS_TAG); a failure throws and is never cached.
export async function getSiteSettings(): Promise<SiteSettings> {
  await io();
  return readSiteSettings();
}

// For the chrome around a page (footer, contact links): a failed read logs and returns null, so one table going
// wrong cannot take every page down. The io() stays outside the try: catching its prerender rejection would put the
// fallback in the static shell. The fallback is also outside the cached read, so it is never cached.
export async function findSiteSettings(): Promise<SiteSettings | null> {
  await io();
  try {
    return await readSiteSettings();
  } catch (error) {
    console.error("Could not load the site settings", error);
    return null;
  }
}

async function readSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheTag(SITE_SETTINGS_TAG);
  // A cached scope cannot read cookies, and the anon client carries no session that could leak into the cache.
  const { data, error } = await createAnonClient()
    .from("site_settings")
    .select("email, phone, min_order_net, instagram")
    .single<SiteSettingsRow>();
  if (error) throw error;
  return {
    email: data.email,
    phone: data.phone,
    minOrderNet: data.min_order_net,
    instagram: data.instagram,
  };
}
