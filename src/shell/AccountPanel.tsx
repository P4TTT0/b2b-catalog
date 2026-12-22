"use client";

import {
  ClipboardList,
  Package,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type { Viewer } from "@/auth/viewer";
import {
  catalogHref,
  catalogQueryFrom,
  NO_CATEGORY,
} from "@/app/admin/catalogo/catalogQuery";
import {
  formatPrice,
  formatUnitPrice,
  formatWholeNumber,
} from "@/catalog/price";
import { TileIcon, tileClasses } from "@/catalog/CategoryTile";
import type { CategoryAccentKey } from "@/catalog/categoryStyle";
import { minimumProgress, missingForMinimum } from "@/orders/totals";
import { buttonClasses } from "@/ui/Button";
import { countBadge } from "@/ui/countBadge";
import { timeAgo } from "@/ui/relativeDay";
import { Bone, LoadingStatus } from "@/ui/Skeleton";

import { loadAccountSummary, logOut } from "./actions";
import type { AdminSummary, ClientSummary } from "./accountSummary";
import { PanelHeading } from "./HeaderMenu";

type Signed = Exclude<Viewer, { kind: "guest" }>;
type Summary = Awaited<ReturnType<typeof loadAccountSummary>>;

const linkClasses =
  "font-bold text-navy transition-colors hover:text-blue focus-ring";
const cardClasses =
  "flex flex-col gap-2.5 rounded-lg border-2 bg-white p-5 shadow-hard-sm";
const cardLabelClasses =
  "text-small font-bold tracking-wider text-muted uppercase";
const cardHeadlineClasses = "text-2xl font-bold text-navy";
const cardDetailClasses = "text-small text-muted";
// The card's one action, across its bottom.
const cardActionClasses = `mt-auto w-full ${buttonClasses("solid")}`;

// Past this, a request that has not answered counts as failed, so the placeholders never stay for good.
const SUMMARY_TIMEOUT_MS = 10_000;

// Fresh numbers each time the panel opens; the last ones stay on screen meanwhile, so only the first open shows
// placeholders. Server actions run one at a time, so opening while a request is still out waits for it instead of
// queuing another in front of the cart's. A failure, no answer in time or an empty one (the session expired, or the
// account lost its prices) shows the error; the next open tries again.
function useSummary(open: boolean) {
  const [summary, setSummary] = useState<Summary>();
  const [failed, setFailed] = useState(false);
  const loading = useRef(false);

  useEffect(() => {
    if (!open || loading.current) return;
    loading.current = true;
    setFailed(false);
    // Not cleared when the panel closes: the request is still out, and the next open will not start another.
    const timeout = setTimeout(() => setFailed(true), SUMMARY_TIMEOUT_MS);
    loadAccountSummary()
      .then(
        (next) => {
          if (next) setSummary(next);
          setFailed(!next);
        },
        () => setFailed(true),
      )
      .finally(() => {
        clearTimeout(timeout);
        loading.current = false;
      });
  }, [open]);

  return { summary, failed };
}

// The account panel of the header: what a client needs before sending an order, or the admin's pending work.
export function AccountPanel({
  viewer,
  name,
  open,
  close,
}: {
  viewer: Signed;
  name: string;
  open: boolean;
  close: () => void;
}) {
  const logOutButton = (
    <form action={logOut}>
      <button type="submit" className={linkClasses}>
        Salir
      </button>
    </form>
  );
  if (viewer.kind === "admin") {
    return (
      <>
        <PanelHeading title="Administrador">
          <div className="flex flex-none items-baseline gap-6">
            <Link href="/admin" onClick={close} className={linkClasses}>
              Ir al panel
            </Link>
            {logOutButton}
          </div>
        </PanelHeading>
        <AdminShortcuts open={open} close={close} />
      </>
    );
  }
  const heading = (
    <PanelHeading
      title={
        <>
          Tu cuenta · <span className="text-navy">{name}</span>
        </>
      }
    >
      {logOutButton}
    </PanelHeading>
  );
  if (viewer.client?.status !== "approved") {
    return (
      <>
        {heading}
        <p className="text-navy">{statusLine(viewer.client?.status)}</p>
      </>
    );
  }
  return (
    <>
      {heading}
      <ClientOverview open={open} close={close} />
    </>
  );
}

function statusLine(status: "pending" | "blocked" | undefined) {
  if (status === "pending") {
    return "Tu cuenta está en revisión. Vas a ver los precios cuando esté aprobada.";
  }
  if (status === "blocked") return "Tu cuenta está bloqueada.";
  return "Tu cuenta todavía no tiene acceso a los precios.";
}

function ClientOverview({ open, close }: { open: boolean; close: () => void }) {
  const { summary, failed } = useSummary(open);
  const client = summary?.kind === "client" ? summary : undefined;
  return (
    <div className="grid grid-cols-3 gap-6">
      {client ? (
        <>
          <CurrentOrder summary={client} close={close} />
          <LastOrder order={client.lastOrder} close={close} />
        </>
      ) : failed ? (
        <p className="col-span-2 self-center text-muted">
          No pudimos cargar tu pedido. Probá de nuevo en un rato.
        </p>
      ) : (
        <>
          <LoadingStatus label="Cargando tu pedido" />
          <Bone className="min-h-52" />
          <Bone className="min-h-52" />
        </>
      )}
      <ul className="flex flex-col">
        {[
          { href: "/pedidos", label: "Mis pedidos" },
          { href: "/categorias?novedades=1", label: "Novedades" },
          { href: "/categorias?ofertas=1", label: "Ofertas" },
        ].map(({ href, label }) => (
          <li
            key={href}
            className="border-b-2 border-dashed border-divider last:border-b-0"
          >
            <Link
              href={href}
              onClick={close}
              className={`block px-3 py-3 ${linkClasses}`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CurrentOrder({
  summary: { cart, minOrderNet },
  close,
}: {
  summary: ClientSummary;
  close: () => void;
}) {
  if (cart.products === 0) {
    return (
      <section aria-label="Tu pedido en curso" className={cardClasses}>
        <p className={cardLabelClasses}>Tu pedido en curso</p>
        <p className={cardHeadlineClasses}>Tu pedido está vacío.</p>
        <p className={cardDetailClasses}>Agregá productos desde el catálogo.</p>
        <Link href="/categorias" onClick={close} className={cardActionClasses}>
          Ver el catálogo
        </Link>
      </section>
    );
  }
  const missing = missingForMinimum(cart.net, minOrderNet);
  const reached = minimumProgress(cart.net, minOrderNet);
  return (
    <section aria-label="Tu pedido en curso" className={cardClasses}>
      <p className={cardLabelClasses}>Tu pedido en curso</p>
      <p className={cardHeadlineClasses}>
        {formatPrice(cart.total)}{" "}
        <span className="text-small font-semibold text-muted">
          con IVA · {cart.products}{" "}
          {cart.products === 1 ? "producto" : "productos"}
        </span>
      </p>
      {minOrderNet > 0 && (
        <>
          <div
            aria-hidden="true"
            className="h-2.5 overflow-hidden rounded-full border-2 bg-white"
          >
            <div
              className="h-full bg-celeste"
              style={{ width: `${reached}%` }}
            />
          </div>
          <p className={cardDetailClasses}>
            {missing > 0 ? (
              <>
                Te faltan{" "}
                <strong className="text-navy">
                  {formatPrice(missing)} + IVA
                </strong>{" "}
                para el pedido mínimo.
              </>
            ) : (
              "Ya llegaste al pedido mínimo."
            )}
          </p>
        </>
      )}
      <Link href="/pedido" onClick={close} className={cardActionClasses}>
        Ir al carrito
      </Link>
    </section>
  );
}

const sentDayFormat = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Argentina/Buenos_Aires",
});

function LastOrder({
  order,
  close,
}: {
  order: ClientSummary["lastOrder"];
  close: () => void;
}) {
  return (
    <section aria-label="Tu último pedido" className={cardClasses}>
      <p className={cardLabelClasses}>Tu último pedido</p>
      {order ? (
        <>
          <p className={cardHeadlineClasses}>
            {sentDayFormat.format(new Date(order.sentAt))}
          </p>
          <p className={cardDetailClasses}>
            {order.products} {order.products === 1 ? "producto" : "productos"} ·{" "}
            {formatPrice(order.total)} con IVA
          </p>
          <Link
            href={`/pedidos/${order.id}`}
            onClick={close}
            className={cardActionClasses}
          >
            Ver el pedido
          </Link>
        </>
      ) : (
        <>
          <p className={cardHeadlineClasses}>Todavía no enviaste pedidos.</p>
          <p className={cardDetailClasses}>
            Cuando envíes uno, lo vas a ver acá.
          </p>
        </>
      )}
    </section>
  );
}

function AdminShortcuts({ open, close }: { open: boolean; close: () => void }) {
  const { summary, failed } = useSummary(open);
  const admin = summary?.kind === "admin" ? summary : undefined;
  if (!admin) {
    return failed ? (
      <p className="text-muted">
        No pudimos cargar el resumen del panel. Probá de nuevo en un rato.
      </p>
    ) : (
      <div className="grid grid-cols-4 gap-4">
        <LoadingStatus label="Cargando el resumen del panel" />
        {[1, 2, 3, 4].map((key) => (
          <Bone key={key} className="h-20" />
        ))}
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-4 gap-4">
      {adminTiles(admin).map(({ href, label, detail, icon, accent, count }) => (
        <li key={label}>
          <Link
            href={href}
            onClick={close}
            className={`relative ${tileClasses}`}
          >
            <TileIcon icon={icon} accent={accent} />
            <span className="flex min-w-0 flex-col">
              {label}
              <span className="text-small font-normal text-muted">
                {detail}
              </span>
            </span>
            {count > 0 && (
              <span
                aria-hidden="true"
                className={`${countBadge} absolute -top-2.5 -right-2.5`}
              >
                {count}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function plural(count: number, one: string, many: string) {
  return `${formatWholeNumber(count)} ${count === 1 ? one : many}`;
}

type AdminTile = {
  href: string;
  label: string;
  detail: string;
  icon: LucideIcon;
  accent: CategoryAccentKey;
  // The pink badge, when above 0.
  count: number;
};

function adminTiles(summary: AdminSummary): AdminTile[] {
  const { pendingClients, ordersToday, lastOrderAt, unfiled, minOrderNet } =
    summary;
  return [
    {
      href: "/admin",
      label: "Clientes",
      detail:
        pendingClients > 0
          ? `${plural(pendingClients, "espera", "esperan")} aprobación`
          : "Ninguno espera aprobación",
      icon: Users,
      accent: "pink",
      count: pendingClients,
    },
    {
      href: "/admin/pedidos",
      label: "Pedidos",
      detail: lastOrderAt
        ? `${ordersToday > 0 ? `${ordersToday} hoy` : "Ninguno hoy"} · último ${timeAgo(lastOrderAt)}`
        : "Todavía no hay pedidos",
      icon: ClipboardList,
      accent: "sky",
      count: 0,
    },
    {
      href:
        unfiled > 0
          ? catalogHref(catalogQueryFrom({ categoria: NO_CATEGORY }))
          : "/admin/catalogo",
      label: "Catálogo",
      detail:
        unfiled > 0
          ? `${plural(unfiled, "producto", "productos")} sin categoría`
          : "Todos tienen categoría",
      icon: Package,
      accent: "yellow",
      count: 0,
    },
    {
      href: "/admin/configuracion",
      label: "Configuración",
      detail: `Mínimo: ${formatUnitPrice(minOrderNet)} + IVA`,
      icon: Settings,
      accent: "indigo",
      count: 0,
    },
  ];
}
