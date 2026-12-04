import Link from "next/link";

import type { Category } from "./categories";
import { accentStyle, categoryIcon } from "./categoryStyle";

// The top-level categories as tiles, with the same icon box as the menu, at a larger size.
export function CategoryGrid({ categories }: { categories: Category[] }) {
  return (
    <section aria-labelledby="catalog" className="flex flex-col gap-5">
      <h2 id="catalog" className="text-section text-navy max-sm:text-[1.75rem]">
        <span className="highlight">Explorá el catálogo</span>
      </h2>
      {/* Wrapped rows, the last one centered: the grid stays symmetric whatever the number of categories. */}
      <ul className="flex flex-wrap justify-center gap-3 md:gap-4">
        {categories.map(({ slug, name, icon, accent }) => {
          const Icon = categoryIcon(icon);
          return (
            <li
              key={slug}
              className="w-[calc((100%-0.75rem)/2)] md:w-[calc((100%-2rem)/3)]"
            >
              <Link
                href={`/categorias/${slug}`}
                // The product cards' border, hard shadow and lift on hover.
                className="flex h-full items-center gap-3 rounded-lg border-2 bg-white p-3 font-bold text-ink shadow-hard-sm transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-[4px_8px_0_var(--color-blue)] focus-ring md:p-4"
              >
                <span
                  style={accentStyle(accent)}
                  className="mr-1 mb-1 flex size-11 flex-none items-center justify-center rounded-sm border-2 border-navy bg-white text-navy shadow-[4px_4px_0_var(--accent)]"
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0">{name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
