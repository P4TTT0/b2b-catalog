import { Mail } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import type { Viewer } from "@/auth/viewer";
import { findSiteSettings, instagramUrl } from "@/settings/siteSettings";

import { InstagramIcon } from "@/ui/InstagramIcon";

import { NEWS_HREF, OFFERS_HREF } from "@/catalog/listingQuery";

import { LogInLink } from "./LogInLink";

const linkClasses = "transition-colors hover:text-celeste";

const catalogLinks = [
  { href: NEWS_HREF, label: "Novedades" },
  { href: "/categorias", label: "Categorías" },
  { href: OFFERS_HREF, label: "Ofertas" },
];

export function Footer({ viewer }: { viewer: Promise<Viewer> }) {
  return (
    <footer className="scalloped-top snap-end snap-always bg-navy text-white">
      <div className="page-width flex flex-col gap-7 pt-10 pb-8 lg:pt-12 lg:pb-7">
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-[2fr_1fr_1fr]">
          <div className="col-span-2 flex flex-col gap-3.5 lg:col-span-1">
            <span className="flex items-center gap-3">
              <Image
                src="/brand/mark-white.svg"
                alt=""
                width={52}
                height={50}
                className="flex-none"
              />
              <span className="text-2xl font-bold tracking-tight">
                Distribuidora Lionel
              </span>
            </span>
            <p className="max-w-80 text-divider">
              Detrás de cada pedido hay una familia con más de 25 años de
              experiencia en el rubro.
            </p>
          </div>
          <nav aria-label="Catálogo" className="flex flex-col gap-2.5">
            <span className="font-bold text-celeste">Catálogo</span>
            {catalogLinks.map(({ href, label }) => (
              <Link key={href} href={href} className={linkClasses}>
                {label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Tu cuenta" className="flex flex-col gap-2.5">
            <span className="font-bold text-celeste">Tu cuenta</span>
            {/* The viewer is runtime data: until it resolves only the order link, which every viewer has, shows. */}
            <Suspense fallback={<OrderLink />}>
              <AccountLinks viewer={viewer} />
            </Suspense>
          </nav>
        </div>
        <div className="flex flex-col-reverse gap-4 border-t border-white/20 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-small text-divider">© Distribuidora Lionel</p>
          <Suspense fallback={null}>
            <FooterContact />
          </Suspense>
        </div>
      </div>
    </footer>
  );
}

function OrderLink() {
  return (
    <Link href="/pedido" className={linkClasses}>
      Tu pedido
    </Link>
  );
}

// The same way into the account the header offers: the login for a guest, the orders (the panel for the admin) after it.
export async function AccountLinks({ viewer }: { viewer: Promise<Viewer> }) {
  const current = await viewer;
  return (
    <>
      {current.kind === "guest" ? (
        <LogInLink className={linkClasses}>Ingresá o registrate</LogInLink>
      ) : (
        <Link
          href={current.kind === "admin" ? "/admin" : "/pedidos"}
          className={linkClasses}
        >
          {current.kind === "admin" ? "Panel" : "Mis pedidos"}
        </Link>
      )}
      <OrderLink />
    </>
  );
}

export async function FooterContact() {
  const settings = await findSiteSettings();
  if (!settings) return null;
  const { email, instagram } = settings;
  return (
    <div className="flex items-center gap-2">
      <a
        href={`mailto:${email}`}
        className="flex min-h-10 items-center gap-2 text-small transition-colors hover:text-celeste"
      >
        <Mail aria-hidden="true" className="size-4 flex-none" />
        {email}
      </a>
      {instagram && (
        <a
          href={instagramUrl(instagram)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram de Distribuidora Lionel (se abre en otra pestaña)"
          className="flex size-10 flex-none items-center justify-center rounded-md transition-colors hover:text-celeste focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-celeste"
        >
          <InstagramIcon className="size-5" />
        </a>
      )}
    </div>
  );
}
