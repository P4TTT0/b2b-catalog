"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { Suspense, use, useEffect, useId, useRef } from "react";

import type { Category } from "@/catalog/categories";
import { CategoryTile } from "@/catalog/CategoryTile";

import { CurrentPage } from "./CurrentPage";
import { useDisclosure } from "./useDisclosure";

const CLOSE_DELAY_MS = 150;

const itemClasses =
  "flex h-10 items-center gap-1.5 rounded-sm px-1.5 text-base xl:px-2.5 font-bold whitespace-nowrap transition-colors duration-150 focus-ring";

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
            className={`${itemClasses} ${current ? "text-navy" : "text-ink hover:text-blue"}`}
          >
            {/* The current page wears the same marker stroke as the section titles. */}
            <span className={current ? "highlight" : undefined}>{label}</span>
          </Link>
        )}
      </CurrentPage>
    </li>
  );
}

// Disclosure, not an ARIA menu: a list of links shown and hidden by one button.
// The mouse opens it on hover; the button toggles it only from the keyboard. Leaving closes it after a short delay, so
// the pointer can cross the bar between the button and the panel.
// The panel hangs from the header sheet (the nearest positioned box, see Header), not from the button: docked it spans
// the page, floating it takes the sheet's width and joins it into one piece (the sheet squares its bottom corners).
function CategoriesMenu({ categories }: { categories: Promise<Category[]> }) {
  const { open, setOpen, root, button } = useDisclosure();
  const listId = useId();
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(closing.current), []);

  return (
    <div
      ref={root}
      data-categories-open={open || undefined}
      onMouseEnter={() => {
        clearTimeout(closing.current);
        setOpen(true);
      }}
      onMouseLeave={() => {
        closing.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        // detail is 0 for clicks fired by Enter or Space.
        onClick={(event) => event.detail === 0 && setOpen(!open)}
        className={`${itemClasses} text-ink hover:text-blue aria-expanded:text-blue`}
      >
        Categorías
        <ChevronDown
          aria-hidden="true"
          className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={listId}
        hidden={!open}
        // Over the sheet's bottom border, with a divider in its place. Capped at the viewport: the tiles scroll and
        // "Ver todo el catálogo" stays in view. It unrolls from the header when it opens and rolls back up when it closes,
        // kept on screen by the discrete display transition; the clip leaves room for the shadow.
        className="absolute inset-x-0 top-full z-20 flex max-h-[calc(100dvh-6rem)] flex-col gap-4 border-t-2 border-b-2 border-t-divider bg-paper px-(--page-gutter) pt-5 pb-6 shadow-panel group-data-floating:-inset-x-0.5 group-data-floating:rounded-b-md group-data-floating:border-x-2 group-data-floating:px-6 group-data-floating:shadow-hard-sm [clip-path:inset(0_-2rem_-2rem_-2rem)] transition-[clip-path,display] transition-discrete duration-200 ease-out starting:[clip-path:inset(0_-2rem_100%_-2rem)] [&[hidden]]:[clip-path:inset(0_-2rem_100%_-2rem)] motion-reduce:transition-none"
      >
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-small font-bold tracking-wider text-muted uppercase">
            Categorías
          </span>
          <Link
            href="/categorias"
            onClick={() => setOpen(false)}
            className="font-bold text-navy transition-colors hover:text-blue focus-ring"
          >
            Ver todo el catálogo <span aria-hidden="true">→</span>
          </Link>
        </div>
        {/* The padding keeps the tiles' shadows, their lift and the focus outline inside the scroll box. */}
        <ul className="-m-2 grid min-h-0 grid-cols-3 gap-4 overflow-y-auto overscroll-contain p-2 xl:grid-cols-4">
          <Suspense fallback={null}>
            <CategoryTiles
              categories={categories}
              onNavigate={() => setOpen(false)}
            />
          </Suspense>
        </ul>
      </div>
    </div>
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
