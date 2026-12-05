import type { Category } from "./categories";
import { CategoryTile } from "./CategoryTile";

// The top-level categories as tiles.
export function CategoryGrid({ categories }: { categories: Category[] }) {
  return (
    <section aria-labelledby="catalog" className="flex flex-col gap-5">
      <h2 id="catalog" className="text-section text-navy max-sm:text-[1.75rem]">
        <span className="highlight">Explorá el catálogo</span>
      </h2>
      {/* Wrapped rows, the last one centered: the grid stays symmetric whatever the number of categories. */}
      <ul className="flex flex-wrap justify-center gap-3 md:gap-4">
        {categories.map((category) => (
          <li
            key={category.slug}
            // One column on very narrow phones: two tiles there are narrower than a long word, even with the icon above it.
            className="w-full min-[22rem]:w-[calc((100%-0.75rem)/2)] md:w-[calc((100%-2rem)/3)]"
          >
            <CategoryTile category={category} />
          </li>
        ))}
      </ul>
    </section>
  );
}
