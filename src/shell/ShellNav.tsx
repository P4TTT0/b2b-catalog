"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense, use } from "react";

import type { Category } from "@/catalog/categories";
import { accentStyle, categoryIcon } from "@/catalog/categoryStyle";

import { CurrentPage } from "./CurrentPage";

// The menu is a short list; the rest is one tap away in the full catalog.
const SHOWN_CATEGORIES = 6;

const focusRing = "focus-visible:outline-2 focus-visible:outline-blue";

type ShellNavProps = {
  // A promise so the shell can prerender while the categories load at request time.
  categories: Promise<Category[]>;
  onNavigate: () => void;
};

export function ShellNav(props: ShellNavProps) {
  return (
    <Suspense fallback={null}>
      <CategoryNav {...props} />
    </Suspense>
  );
}

function CategoryNav({ categories, onNavigate }: ShellNavProps) {
  const all = use(categories);

  return (
    <nav aria-label="Categorías" className="flex flex-col gap-2">
      <span className="pb-1 text-small font-bold tracking-widest text-muted uppercase">
        Categorías
      </span>
      <ul className="grid grid-cols-2 gap-2">
        {all.slice(0, SHOWN_CATEGORIES).map(({ slug, name, icon, accent }) => {
          const href = `/categorias/${slug}`;
          const Icon = categoryIcon(icon);
          return (
            // An odd last one takes the whole row instead of leaving a hole.
            <li key={slug} className="last:odd:col-span-2">
              <CurrentPage href={href}>
                {(current) => (
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={current ? "page" : undefined}
                    className={`flex h-13 items-center gap-2.5 rounded-sm border-2 px-2.5 font-bold ${focusRing} ${
                      current
                        ? "border-navy bg-navy text-white"
                        : "border-divider bg-white text-ink"
                    }`}
                  >
                    <span
                      style={accentStyle(accent)}
                      className="flex size-8 flex-none mr-0.75 mb-0.75 items-center justify-center rounded-sm border-2 border-navy bg-white text-navy shadow-[3px_3px_0_var(--accent)]"
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0 truncate">{name}</span>
                  </Link>
                )}
              </CurrentPage>
            </li>
          );
        })}
      </ul>
      <Link
        href="/categorias"
        onClick={onNavigate}
        className={`flex h-12 items-center justify-between rounded-sm border-2 border-dashed border-line px-3.5 font-bold text-navy ${focusRing}`}
      >
        {all.length > SHOWN_CATEGORIES
          ? `Ver las ${all.length} categorías`
          : "Ver todo el catálogo"}
        <ArrowRight aria-hidden="true" className="size-4.5" />
      </Link>
    </nav>
  );
}
