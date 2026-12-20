import { ChevronRight, LayoutGrid } from "lucide-react";
import { createElement, type ReactNode } from "react";

import type { CategoryNode } from "./categories";
import { scopeOf } from "./categoryTree";
import { accentStyle, categoryIcon } from "./categoryStyle";
import type { ListingChanges } from "./listingQuery";
import { ListingLink } from "./ListingNavigation";

// "page" is the option shown; "ancestor" is a category whose subcategory is shown.
type Current = "page" | "ancestor" | false;

// Without onSelect an option links to the listing with the category applied (the desktop panel); with it, the option
// only reports it (the phone sheet's draft).
function Choice({
  onSelect,
  slug,
  current,
  className,
  children,
}: {
  onSelect?: (changes: ListingChanges) => void;
  slug?: string;
  current: Current;
  className: string;
  children: ReactNode;
}) {
  const classes = `${className} focus-ring`;
  return onSelect ? (
    <button
      type="button"
      aria-pressed={current === "page"}
      onClick={() => onSelect({ slug: slug ?? null })}
      className={`${classes} w-full text-left`}
    >
      {children}
    </button>
  ) : (
    <ListingLink
      changes={{ slug: slug ?? null }}
      aria-current={current === "page" ? "page" : current ? "true" : undefined}
      className={classes}
    >
      {children}
    </ListingLink>
  );
}

const row =
  "flex min-h-11 items-center gap-3 rounded-md px-2 py-1 font-bold transition-colors";
const rowClasses = (active: boolean) =>
  `${row} ${active ? "bg-navy text-white" : "text-navy hover:bg-surface"}`;

// "Todo el catálogo" and each category; the current one opens its subcategories below it, as radio-like rows.
export function CategoryOptions({
  categories,
  slug,
  onSelect,
}: {
  categories: CategoryNode[];
  slug?: string;
  onSelect?: (changes: ListingChanges) => void;
}) {
  const currentCategory = slug
    ? scopeOf(categories, slug)?.category
    : undefined;

  return (
    <ul className="flex flex-col gap-1">
      <li>
        <Choice
          onSelect={onSelect}
          current={!slug && "page"}
          className={rowClasses(!slug)}
        >
          <IconSquare shadow="var(--color-celeste)">
            <LayoutGrid aria-hidden="true" className="size-4" />
          </IconSquare>
          Todo el catálogo
        </Choice>
      </li>
      {categories.map((category) => {
        const active = category.slug === currentCategory?.slug;
        const hasChildren = category.children.length > 0;
        return (
          <li key={category.slug}>
            <Choice
              onSelect={onSelect}
              slug={category.slug}
              current={slug === category.slug ? "page" : active && "ancestor"}
              className={rowClasses(active)}
            >
              <span style={accentStyle(category.accent)}>
                <IconSquare shadow="var(--accent)">
                  {createElement(categoryIcon(category.icon), {
                    "aria-hidden": true,
                    className: "size-4",
                  })}
                </IconSquare>
              </span>
              {category.name}
              {hasChildren && (
                <ChevronRight
                  aria-hidden="true"
                  className={`ml-auto size-4 flex-none transition-[rotate] duration-150 motion-reduce:transition-none ${
                    active ? "rotate-90" : ""
                  }`}
                />
              )}
            </Choice>
            {active && hasChildren && (
              <ul className="mt-1 ml-5 flex flex-col border-l-2 border-divider pl-2">
                {[
                  { slug: category.slug, label: `Todo ${category.name}` },
                  ...category.children.map(({ slug, name }) => ({
                    slug,
                    label: name,
                  })),
                ].map((option) => (
                  <li key={option.slug}>
                    <Choice
                      onSelect={onSelect}
                      slug={option.slug}
                      current={slug === option.slug && "page"}
                      className="flex min-h-10 items-center gap-3 rounded-md px-2 font-bold text-navy transition-colors hover:bg-surface"
                    >
                      <span
                        aria-hidden="true"
                        className={`size-4 flex-none rounded-full border-2 ${
                          slug === option.slug ? "bg-navy" : "bg-white"
                        }`}
                      />
                      {option.label}
                    </Choice>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// The 2 px shadow reserves its room with a margin of the same size, so the square and its shadow align together.
function IconSquare({
  shadow,
  children,
}: {
  shadow: string;
  children: ReactNode;
}) {
  return (
    <span
      style={{ boxShadow: `2px 2px 0 ${shadow}` }}
      className="mr-0.5 mb-0.5 flex size-8 flex-none items-center justify-center rounded-sm border-2 bg-white text-navy"
    >
      {children}
    </span>
  );
}
