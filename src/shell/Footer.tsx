import { Mail } from "lucide-react";
import Image from "next/image";
import { Suspense } from "react";

import {
  findSiteSettings,
  instagramUrl,
  whatsappUrl,
} from "@/settings/siteSettings";

import { InstagramIcon } from "@/ui/InstagramIcon";
import { WhatsAppIcon } from "@/ui/WhatsAppIcon";

// Celeste, not the site's blue: blue on navy would not show, neither on hover nor as the focus outline.
const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-celeste";

// White on navy with a celeste hard shadow; it rises a little on hover.
const pressable =
  "flex h-11 items-center justify-center rounded-md border-2 border-navy bg-white font-bold text-navy shadow-[3px_3px_0_var(--color-celeste)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[4px_5px_0_var(--color-celeste)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-celeste";

// The brands' light colors fade on the white button: a short navy shadow outlines the icon.
const brandIcon = "size-6 drop-shadow-[0_1px_1px_rgb(10_36_99/0.45)]";

// One compact band: the brand, the WhatsApp and the Instagram; under it the copyright and the email. The catalog, the account and
// the cart live in the header.
export function Footer() {
  return (
    <footer className="scalloped-top snap-end snap-always bg-navy text-white">
      <div className="page-width flex flex-col gap-6 pt-8 pb-6">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
          <span className="flex items-center gap-2.5">
            <Image
              src="/brand/mark-white.svg"
              alt=""
              width={36}
              height={35}
              className="flex-none"
            />
            <span className="text-lg font-bold tracking-tight">
              Distribuidora Lionel
            </span>
          </span>
          <div className="flex items-center gap-4">
            <Suspense fallback={null}>
              <WhatsAppLink />
              <InstagramLink />
            </Suspense>
          </div>
        </div>
        <div className="flex flex-col items-center gap-2 border-t border-white/15 pt-4 text-center text-small text-divider lg:flex-row lg:justify-between lg:text-left">
          <p>
            © Distribuidora Lionel · Detrás de cada pedido hay una familia con
            más de 25 años de experiencia en el rubro.
          </p>
          <Suspense fallback={null}>
            <EmailLink />
          </Suspense>
        </div>
      </div>
    </footer>
  );
}

// If the settings cannot be read, or hold no phone, the footer goes on without it.
export async function WhatsAppLink() {
  const settings = await findSiteSettings();
  const href = settings && whatsappUrl(settings.phone);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp de Distribuidora Lionel (se abre en otra pestaña)"
      className={`${pressable} w-11`}
    >
      <WhatsAppIcon className={brandIcon} />
    </a>
  );
}

export async function InstagramLink() {
  const settings = await findSiteSettings();
  if (!settings?.instagram) return null;
  return (
    <a
      href={instagramUrl(settings.instagram)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Instagram de Distribuidora Lionel (se abre en otra pestaña)"
      className={`${pressable} w-11`}
    >
      <InstagramIcon className={brandIcon} />
    </a>
  );
}

// If the settings cannot be read the footer goes on without it.
export async function EmailLink() {
  const settings = await findSiteSettings();
  if (!settings) return null;
  return (
    <a
      href={`mailto:${settings.email}`}
      className={`flex min-h-10 items-center gap-2 rounded-sm transition-colors hover:text-celeste ${focus}`}
    >
      <Mail aria-hidden="true" className="size-4 flex-none" />
      {settings.email}
    </a>
  );
}
