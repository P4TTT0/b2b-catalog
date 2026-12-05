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
      className={tileClasses}
    >
      <TileIcon icon={categoryIcon(icon)} accent={accent} />
      {/* On phones a long word ("manualidades") is wider than the text column: two lines at most and an ellipsis keep
          every tile one height. */}
      <span className="line-clamp-2 min-w-0 text-ellipsis">{name}</span>
    </Link>
  );
}
