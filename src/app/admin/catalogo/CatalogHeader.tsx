"use client";

import { ListTree, Package, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { formatWholeNumber } from "@/catalog/price";

import { opensElsewhere, useCatalogLoading } from "./CatalogLoading";
import type { CatalogTabCounts } from "./catalogTabCounts";

type Tab = {
  label: string;
  href: string;
  purpose: string;
  Icon: LucideIcon;
};

const tabs: Tab[] = [
  {
    label: "Productos",
    href: "/admin/catalogo",
    purpose: "Fotos, nombre en la web, cantidades, ofertas y agotados.",
    Icon: Package,
  },
  {
    label: "Categorías",
    href: "/admin/catalogo/categorias",
    purpose: "Las categorías y subcategorías de la tienda.",
    Icon: ListTree,
  },
];

function countOf(href: string, counts?: CatalogTabCounts) {
  if (!counts) return null;
  return href === tabs[0].href
    ? formatWholeNumber(counts.products)
    : `${formatWholeNumber(counts.categories)} · ${formatWholeNumber(counts.subcategories)}`;
}

// The title of the catalog and the folder tabs between its views. The active tab joins the panel under it: the tabs
// sit one border over the panel's top edge, and the active one has no bottom border, so it opens into the panel. The
// layout keeps the header while the views change; the tab clicked turns active at once and the view under it shows its
// own loading shape. Without `counts` (while they load) the tabs show only their names.
export function CatalogHeader({
  counts,
  status,
}: {
  counts?: CatalogTabCounts;
  // The Ventas 32 sync status, beside the title.
  status?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { start, target, setTarget } = useCatalogLoading();
  const unfiled = counts?.unfiled ?? 0;
  const current =
    tabs.find((tab) => tab.href === (target ?? pathname)) ?? tabs[0];

  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <h1 className="text-section text-navy">Catálogo</h1>
        {status}
      </div>
      <nav
        aria-label="Secciones del catálogo"
        className="relative z-1 -mb-0.5 flex items-end gap-2.5"
      >
        {tabs.map(({ label, href, purpose, Icon }) => {
          const active = href === current.href;
          const count = countOf(href, counts);
          return (
            <Link
              key={href}
              href={href}
              scroll={false}
              aria-current={active ? "page" : undefined}
              onClick={(event) => {
                if (event.defaultPrevented || opensElsewhere(event)) return;
                event.preventDefault();
                start(() => {
                  setTarget(href);
                  router.push(href, { scroll: false });
                });
              }}
              className={`flex min-w-0 flex-1 items-start gap-3 rounded-t-md border-2 px-4 pt-3 focus-ring sm:max-w-100 sm:gap-4 sm:px-5 ${
                active
                  ? "border-b-0 bg-surface pb-3.5 shadow-[inset_0_6px_0_var(--color-celeste)] sm:pt-5"
                  : "bg-dimmed pb-3 hover:bg-surface"
              }`}
            >
              {/* No icon on a phone: beside it, the tab name does not fit. */}
              <span
                aria-hidden="true"
                className={`hidden size-11 flex-none items-center justify-center rounded-sm border-2 text-navy sm:flex ${
                  active
                    ? "bg-celeste shadow-[3px_3px_0_var(--color-navy)]"
                    : "bg-white"
                }`}
              >
                <Icon className="size-5.5" />
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span
                  className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xl font-bold ${
                    active ? "text-navy" : "text-muted"
                  }`}
                >
                  {label}
                  {count && (
                    <span className="min-w-6.5 rounded-full bg-white px-2 text-center text-small leading-5 font-bold text-muted tabular-nums">
                      {count}
                    </span>
                  )}
                  {href === tabs[0].href && unfiled > 0 && (
                    <span className="rounded-full border-[1.5px] border-warning bg-warning-bg px-2 text-small leading-5 font-bold whitespace-nowrap text-warning tabular-nums">
                      {formatWholeNumber(unfiled)} sin categoría
                    </span>
                  )}
                </span>
                <span className="hidden text-small text-muted sm:block">
                  {purpose}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
