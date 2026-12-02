"use client";

import {
  ClipboardList,
  LogOut,
  Menu,
  Package,
  Settings,
  Store,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";

import { logOut } from "@/shell/actions";
import { useDisclosure } from "@/shell/useDisclosure";

import { adminSection } from "./adminSection";

// The light hover is only for inactive items: on the active one it would hide the white text.
const item =
  "relative flex min-h-11 w-full items-center gap-3.5 rounded-md px-3 font-bold focus-ring";
const inactive = `${item} text-navy hover:bg-surface`;
const active = `${item} bg-navy text-white hover:bg-ink`;

// Below lg the rail is hidden; this bar carries the same items in a disclosure menu.
export function AdminMobileBar({ pending }: { pending: number }) {
  const { open, setOpen, root, button } = useDisclosure();
  const menuId = useId();
  const section = adminSection(usePathname());
  const close = () => setOpen(false);

  return (
    <header
      ref={root}
      className="sticky top-0 z-10 border-b-2 bg-white lg:hidden"
    >
      <div className="flex items-center gap-3 px-4 py-2">
        <Image
          src="/brand/mark.svg"
          alt=""
          width={60}
          height={58}
          className="w-9 flex-none"
        />
        <span className="flex-1 font-bold text-navy">Administración</span>
        <button
          ref={button}
          type="button"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen(!open)}
          className="flex size-11 flex-none items-center justify-center rounded-md border-2 text-navy transition-[background-color,scale] duration-150 hover:bg-surface active:scale-90"
        >
          {open ? (
            <X aria-hidden="true" className="size-5" />
          ) : (
            <Menu aria-hidden="true" className="size-5" />
          )}
        </button>
      </div>
      <nav
        id={menuId}
        hidden={!open}
        aria-label="Secciones del panel"
        className="absolute inset-x-0 top-full flex flex-col gap-1 border-b-2 bg-white p-3 shadow-panel"
      >
        <Link
          href="/admin"
          aria-current={section === "clients" ? "page" : undefined}
          onClick={close}
          className={section === "clients" ? active : inactive}
        >
          <Users aria-hidden="true" className="size-5.5 flex-none" />
          Clientes
          {pending > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-pink px-1.5 text-small text-white">
              {pending}
              <span className="sr-only"> pendientes</span>
            </span>
          )}
        </Link>
        <Link
          href="/admin/pedidos"
          aria-current={section === "orders" ? "page" : undefined}
          onClick={close}
          className={section === "orders" ? active : inactive}
        >
          <ClipboardList aria-hidden="true" className="size-5.5 flex-none" />
          Pedidos
        </Link>
        <Link
          href="/admin/catalogo"
          aria-current={section === "catalog" ? "page" : undefined}
          onClick={close}
          className={section === "catalog" ? active : inactive}
        >
          <Package aria-hidden="true" className="size-5.5 flex-none" />
          Catálogo
        </Link>
        <Link
          href="/admin/configuracion"
          aria-current={section === "settings" ? "page" : undefined}
          onClick={close}
          className={section === "settings" ? active : inactive}
        >
          <Settings aria-hidden="true" className="size-5.5 flex-none" />
          Configuración
        </Link>
        <Link href="/" onClick={close} className={inactive}>
          <Store aria-hidden="true" className="size-5.5 flex-none" />
          Volver al sitio
        </Link>
        <form action={logOut}>
          <button type="submit" className={`${inactive} text-left`}>
            <LogOut aria-hidden="true" className="size-5.5 flex-none" />
            Salir
          </button>
        </form>
      </nav>
    </header>
  );
}
