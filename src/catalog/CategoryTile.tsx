import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { createElement } from "react";

import type { Category } from "./categories";
import {
  accentStyle,
  categoryIcon,
  type CategoryAccentKey,
} from "./categoryStyle";

// The site's tile: the product cards' border, hard shadow and lift on hover. Also the admin's shortcuts in the account
// panel.
export const tileClasses =
  "flex h-full items-center gap-3 rounded-lg border-2 bg-white p-3 font-bold text-ink shadow-hard-sm transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-[4px_8px_0_var(--color-blue)] focus-ring md:p-4";

// The tile's icon box, with the shadow of its accent.
export function TileIcon({
  icon,
  accent,
}: {
  icon: LucideIcon;
  accent: CategoryAccentKey;
}) {
  return (
    <span
      style={accentStyle(accent)}
      className="mr-1 mb-1 flex size-11 flex-none items-center justify-center rounded-sm border-2 border-navy bg-white text-navy shadow-[4px_4px_0_var(--accent)]"
    >
      {createElement(icon, { "aria-hidden": true, className: "size-5" })}
    </span>
  );
}

// A top-level category as a tile, on the home page and in the header's categories menu.
export function CategoryTile({
  category: { slug, name, icon, accent },
  onNavigate,
}: {
  category: Category;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={`/categorias/${slug}`}
      onClick={onNavigate}
      // On phones with two tiles a row, the icon goes above the name: beside it, a long word ("manualidades") is wider than
      // the text column. Narrower phones have one tile a row (CategoryGrid), with room for the icon beside the name.
      className={`${tileClasses} min-[22rem]:max-sm:flex-col min-[22rem]:max-sm:items-start min-[22rem]:max-sm:gap-2`}
    >
      <TileIcon icon={categoryIcon(icon)} accent={accent} />
      <span className="min-w-0">{name}</span>
    </Link>
  );
}
