"use client";

import Link from "next/link";
import { use } from "react";

import type { Viewer } from "@/auth/viewer";
import { Button, buttonClasses } from "@/ui/Button";
import { Bone, TextBone } from "@/ui/Skeleton";

import { logOut } from "./actions";
import { LogInLink } from "./LogInLink";
import { AccountPanel } from "./AccountPanel";
import { HeaderMenu } from "./HeaderMenu";

const nameOf = (viewer: Viewer) =>
  viewer.kind === "admin"
    ? "Administrador"
    : (viewer.kind === "user" && viewer.client?.businessName) || "Mi cuenta";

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
  return <AccountMenu viewer={current} />;
}

// The header keeps one slot for the account: a HeaderMenu whose panel holds what the account needs (AccountPanel).
// Between min-w-28 and max-w-52, so the search, not a long name, takes the spare room. A name that does not fit ends in
// an ellipsis, and the panel shows it whole.
function AccountMenu({
  viewer,
}: {
  viewer: Exclude<Viewer, { kind: "guest" }>;
}) {
  const name = nameOf(viewer);
  return (
    <HeaderMenu
      label={<span className="truncate">{name}</span>}
      className="hidden max-w-52 min-w-28 lg:block"
      buttonClassName="max-w-full px-2.5 text-navy"
    >
      {({ open, close }) => (
        <AccountPanel viewer={viewer} name={name} open={open} close={close} />
      )}
    </HeaderMenu>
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
