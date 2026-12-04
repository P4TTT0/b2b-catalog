"use client";

import Link from "next/link";
import { Suspense, use } from "react";

import type { Category } from "@/catalog/categories";
import { CategoryTile } from "@/catalog/CategoryTile";

import { CurrentPage } from "./CurrentPage";
import { HeaderMenu, PanelHeading } from "./HeaderMenu";

const itemPadding = "px-1.5 whitespace-nowrap xl:px-2.5";

// Desktop only; on smaller screens the categories live in MobileMenu. Novedades and Ofertas are left to the home page,
// so the search and the client's name keep their room.
export function TopNav({ categories }: { categories: Promise<Category[]> }) {
  return (
    <nav aria-label="Principal" className="hidden flex-none lg:block">
      <ul className="flex items-center gap-0.5">
        <TopNavLink href="/" label="Inicio" />
        <li>
          <CategoriesMenu categories={categories} />
        </li>
      </ul>
    </nav>
  );
}

function TopNavLink({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <CurrentPage href={href}>
        {(current) => (
          <Link
            href={href}
            aria-current={current ? "page" : undefined}
            className={`flex h-10 items-center rounded-sm text-base font-bold transition-colors duration-150 focus-ring ${itemPadding} ${current ? "text-navy" : "text-ink hover:text-blue"}`}
          >
            {/* The current page wears the same marker stroke as the section titles. */}
            <span className={current ? "highlight" : undefined}>{label}</span>
          </Link>
        )}
      </CurrentPage>
    </li>
  );
}

// The Categorías panel: the top-level categories as tiles. Capped at the viewport by HeaderMenu: the tiles scroll and
// "Ver todo el catálogo" stays in view.
function CategoriesMenu({ categories }: { categories: Promise<Category[]> }) {
  return (
    <HeaderMenu label="Categorías" buttonClassName={`${itemPadding} text-ink`}>
      {({ close }) => (
        <>
          <PanelHeading title="Categorías">
            <Link
              href="/categorias"
              onClick={close}
              className="font-bold text-navy transition-colors hover:text-blue focus-ring"
            >
              Ver todo el catálogo <span aria-hidden="true">→</span>
            </Link>
          </PanelHeading>
          {/* The padding keeps the tiles' shadows, their lift and the focus outline inside the scroll box. */}
          <ul className="-m-2 grid min-h-0 grid-cols-3 gap-4 overflow-y-auto overscroll-contain p-2 xl:grid-cols-4">
            <Suspense fallback={null}>
              <CategoryTiles categories={categories} onNavigate={close} />
            </Suspense>
          </ul>
        </>
      )}
    </HeaderMenu>
  );
}

function CategoryTiles({
  categories,
  onNavigate,
}: {
  categories: Promise<Category[]>;
  onNavigate: () => void;
}) {
  return use(categories).map((category) => (
    <li key={category.slug}>
      <CategoryTile category={category} onNavigate={onNavigate} />
    </li>
  ));
}
