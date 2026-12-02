"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { use, useId } from "react";

import type { Viewer } from "@/auth/viewer";
import { Button, buttonClasses } from "@/ui/Button";
import { Bone, TextBone } from "@/ui/Skeleton";

import { logOut } from "./actions";
import { LogInLink } from "./LogInLink";
import { useDisclosure } from "./useDisclosure";

const nameOf = (viewer: Viewer) =>
  viewer.kind === "admin"
    ? "Administrador"
    : (viewer.kind === "user" && viewer.client?.businessName) || "Mi cuenta";

const menuItemClasses =
  "w-full rounded-sm px-3 py-2 text-left font-bold whitespace-nowrap text-navy hover:bg-surface focus-visible:outline-2 focus-visible:outline-blue";

// Desktop only; on smaller screens the same actions live in MobileMenu.
export function DesktopAccount({ viewer }: { viewer: Promise<Viewer> }) {
  const current = use(viewer);
  if (current.kind === "guest") {
    return (
      <LogInLink className="hidden flex-none text-base font-bold whitespace-nowrap text-navy transition-colors hover:text-blue lg:block">
        {/* Below xl the row keeps the search readable; the login page offers registering too. */}
        Ingresá <span className="hidden xl:inline">o registrate</span>
      </LogInLink>
    );
  }
  return (
    <AccountMenu name={nameOf(current)} admin={current.kind === "admin"} />
  );
}

// A disclosure, not a link: the header keeps one slot for the account whatever actions the menu grows.
function AccountMenu({ name, admin }: { name: string; admin: boolean }) {
  const { open, setOpen, root, button } = useDisclosure();
  const panelId = useId();

  return (
    // Between min-w-28 and max-w-52, so the search, not a long name, takes the spare room. A name that does not fit ends
    // in an ellipsis, and the menu shows it whole.
    <div ref={root} className="relative hidden max-w-52 min-w-28 lg:block">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex h-10 max-w-full items-center gap-1.5 rounded-sm px-2.5 text-base font-bold text-navy transition-colors hover:text-blue focus-ring"
      >
        <span className="truncate">{name}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 flex-none transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute top-full right-0 z-20 mt-2 w-max max-w-80 rounded-md border-2 bg-white p-1.5 shadow-hard-sm"
      >
        <p className="border-b-2 border-dashed border-divider px-3 pt-1.5 pb-2.5 mb-1.5 text-small text-muted">
          Ingresaste como
          <strong className="block text-base text-navy">{name}</strong>
        </p>
        {/* The admin's orders are in the panel, with everyone's. */}
        <Link
          href={admin ? "/admin" : "/pedidos"}
          onClick={() => setOpen(false)}
          className={`block ${menuItemClasses}`}
        >
          {admin ? "Panel" : "Mis pedidos"}
        </Link>
        <form action={logOut}>
          <button type="submit" className={menuItemClasses}>
            Salir
          </button>
        </form>
      </div>
    </div>
  );
}

const mobileAccountClasses = "rounded-lg border-2 bg-white p-4 shadow-hard-sm";

// The top of the mobile menu: who is signed in, then the client's orders (the panel for the admin) and Salir. The
// order being built is not here: the header's cart, with its count, is always one tap away. A guest gets the way in
// instead.
export function MobileAccount({
  viewer,
  onNavigate,
}: {
  viewer: Promise<Viewer>;
  onNavigate: () => void;
}) {
  const current = use(viewer);
  if (current.kind === "guest") {
    return (
      <section
        aria-label="Tu cuenta"
        className={`flex flex-col gap-3 ${mobileAccountClasses}`}
      >
        <p className="font-bold text-navy">
          Ingresá para ver los precios y hacer tu pedido.
        </p>
        <LogInLink onClick={onNavigate} className={buttonClasses("primary")}>
          Ingresá o registrate
        </LogInLink>
      </section>
    );
  }
  const admin = current.kind === "admin";
  return (
    <section
      aria-label="Tu cuenta"
      className={`flex flex-col gap-3 ${mobileAccountClasses}`}
    >
      <p className="min-w-0 grow text-small text-muted">
        Ingresaste como
        <strong className="block truncate text-lg text-navy">
          {nameOf(current)}
        </strong>
      </p>
      <form action={logOut} className="flex gap-2">
        <Link
          href={admin ? "/admin" : "/pedidos"}
          onClick={onNavigate}
          className={`${buttonClasses("primary")} flex-1`}
        >
          {admin ? "Panel" : "Mis pedidos"}
        </Link>
        <Button type="submit" variant="secondary">
          Salir
        </Button>
      </form>
    </section>
  );
}

// The signed-in card, so the menu does not shift when the account arrives.
export function MobileAccountSkeleton() {
  return (
    <div className={`flex flex-col gap-3 ${mobileAccountClasses}`}>
      <div>
        <TextBone className="w-24 text-small" />
        <TextBone className="w-40 text-lg" />
      </div>
      <div className="flex gap-2">
        <Bone className="min-h-12 flex-1" />
        <Bone className="min-h-12 w-20" />
      </div>
    </div>
  );
}
