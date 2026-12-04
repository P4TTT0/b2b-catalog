"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { createElement, Suspense, use, useId } from "react";

import type { Category } from "@/catalog/categories";
import { accentStyle, categoryIcon } from "@/catalog/categoryStyle";

import { CurrentPage } from "./CurrentPage";
import { useDisclosure } from "./useDisclosure";

const itemClasses =
  "flex h-10 items-center gap-1.5 rounded-sm px-1.5 text-base xl:px-2.5 font-bold whitespace-nowrap transition-colors duration-150 focus-ring";

// Desktop only; on smaller screens the categories live in MobileMenu. Novedades and Ofertas are left to the home page
// and the footer, so the search and the client's name keep their room.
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
// The mouse opens it on hover; the button toggles it only from the keyboard.
function CategoriesMenu({ categories }: { categories: Promise<Category[]> }) {
  const { open, setOpen, root, button } = useDisclosure();
  const listId = useId();

  return (
    <div
      ref={root}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      className="relative"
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
        // The ::before bridges the gap below the button so the pointer can reach the panel without closing it.
        // Capped at the viewport (7rem clears the header): the list scrolls and "Ver todo el catálogo" stays in view.
        className="absolute top-full left-0 z-20 mt-5 flex max-h-[calc(100dvh-7rem)] w-xl flex-col gap-6 rounded-lg border-2 bg-white p-7 shadow-hard before:absolute before:inset-x-0 before:-top-6 before:h-6 short:gap-4 short:p-5 2xl:w-4xl"
      >
        {/* The padding keeps the icons' shadows and the focus outline inside the scroll box. */}
        <ul className="-m-1 grid min-h-0 grid-cols-2 gap-x-10 gap-y-4 overflow-y-auto overscroll-contain p-1 short:gap-y-2 2xl:grid-cols-3">
          <Suspense fallback={null}>
            <CategoryLinks
              categories={categories}
              onNavigate={() => setOpen(false)}
            />
          </Suspense>
        </ul>
        <Link
          href="/categorias"
          onClick={() => setOpen(false)}
          className="self-start font-bold text-navy transition-colors hover:text-blue focus-ring"
        >
          Ver todo el catálogo <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}

function CategoryLinks({
  categories,
  onNavigate,
}: {
  categories: Promise<Category[]>;
  onNavigate: () => void;
}) {
  return use(categories).map(({ slug, name, icon, accent }) => (
    <li key={slug}>
      <Link
        href={`/categorias/${slug}`}
        onClick={onNavigate}
        className="group flex items-center gap-4 rounded-md p-1 text-lg text-ink transition-colors hover:text-blue focus-visible:outline-2 focus-visible:outline-blue short:text-base"
      >
        <span
          style={accentStyle(accent)}
          className="flex size-14 flex-none short:size-11 mr-1 mb-1 items-center justify-center rounded-md border-2 bg-white text-navy shadow-[4px_4px_0_var(--accent)] transition-[translate,box-shadow] duration-150 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:shadow-[6px_6px_0_var(--accent)]"
        >
          {createElement(categoryIcon(icon), {
            "aria-hidden": true,
            className: "size-6",
          })}
        </span>
        {name}
      </Link>
    </li>
  ));
}
