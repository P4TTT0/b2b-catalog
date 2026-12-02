"use client";

import {
  ClipboardList,
  LogOut,
  Package,
  Settings,
  Store,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { logOut } from "@/shell/actions";

import { adminSection } from "./adminSection";

// Icons only at rest. It grows over the content, never pushes it, on hover and on keyboard focus.
// The labels stay in the DOM (just transparent) so a screen reader reads them while it is collapsed.
// The light hover is only for inactive items: on the active one it would hide the white text.
const item =
  "relative flex min-h-11 w-full items-center gap-3.5 rounded-md px-3 font-bold focus-ring";
const inactive = `${item} text-navy hover:bg-surface`;
const active = `${item} bg-navy text-white hover:bg-ink`;
const fadeIn =
  "opacity-0 transition-opacity duration-150 group-has-[:focus-visible]:opacity-100 group-hover:opacity-100 motion-reduce:transition-none";
const label = `whitespace-nowrap ${fadeIn}`;
const badge =
  "flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-pink px-1.5 text-small text-white";

function Label({ children }: { children: ReactNode }) {
  return <span className={label}>{children}</span>;
}

export function AdminRail({ pending }: { pending: number }) {
  const section = adminSection(usePathname());

  return (
    <nav
      aria-label="Secciones del panel"
      className="group fixed inset-y-0 left-0 z-10 hidden w-19 lg:flex flex-col gap-1.5 overflow-hidden border-r-2 bg-white px-3.5 py-5 transition-[width,box-shadow] duration-200 hover:w-63 hover:shadow-panel has-[:focus-visible]:w-63 has-[:focus-visible]:shadow-panel motion-reduce:transition-none"
    >
      <div className="flex items-center gap-3 px-0.5 pb-4">
        <Image
          src="/brand/mark.svg"
          alt=""
          width={60}
          height={58}
          className="w-10 flex-none"
        />
        <span className={`${label} flex flex-col leading-tight`}>
          <strong className="text-navy">Distribuidora Lionel</strong>
          <span className="text-small text-muted">Administración</span>
        </span>
      </div>

      <Link
        href="/admin"
        aria-current={section === "clients" ? "page" : undefined}
        className={section === "clients" ? active : inactive}
      >
        <Users aria-hidden="true" className="size-5.5 flex-none" />
        <Label>Clientes</Label>
        {pending > 0 && (
          <>
            {/* Collapsed: over the icon's corner. Expanded: at the end of the row. */}
            <span
              aria-hidden="true"
              className={`${badge} absolute top-0.5 left-7 transition-opacity duration-150 group-has-[:focus-visible]:opacity-0 group-hover:opacity-0 motion-reduce:transition-none`}
            >
              {pending}
            </span>
            <span aria-hidden="true" className={`${badge} ml-auto ${fadeIn}`}>
              {pending}
            </span>
            <span className="sr-only">{pending} pendientes</span>
          </>
        )}
      </Link>

      <Link
        href="/admin/pedidos"
        aria-current={section === "orders" ? "page" : undefined}
        className={section === "orders" ? active : inactive}
      >
        <ClipboardList aria-hidden="true" className="size-5.5 flex-none" />
        <Label>Pedidos</Label>
      </Link>

      <Link
        href="/admin/catalogo"
        aria-current={section === "catalog" ? "page" : undefined}
        className={section === "catalog" ? active : inactive}
      >
        <Package aria-hidden="true" className="size-5.5 flex-none" />
        <Label>Catálogo</Label>
      </Link>

      <Link
        href="/admin/configuracion"
        aria-current={section === "settings" ? "page" : undefined}
        className={section === "settings" ? active : inactive}
      >
        <Settings aria-hidden="true" className="size-5.5 flex-none" />
        <Label>Configuración</Label>
      </Link>

      <div className="mt-auto flex flex-col gap-1 border-t-2 border-divider pt-3.5">
        <Link href="/" className={inactive}>
          <Store aria-hidden="true" className="size-5.5 flex-none" />
          <Label>Volver al sitio</Label>
        </Link>
        <form action={logOut}>
          <button type="submit" className={`${inactive} text-left`}>
            <LogOut aria-hidden="true" className="size-5.5 flex-none" />
            <Label>Salir</Label>
          </button>
        </form>
      </div>
    </nav>
  );
}
