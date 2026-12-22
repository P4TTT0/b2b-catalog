import { createElement } from "react";

import type { Category } from "./categories";
import { accentStyle, categoryIcon } from "./categoryStyle";

// A product's category: its navy icon and name in a white pill with the category's accent border. The pill keeps one
// line: a long name ends in an ellipsis instead of wrapping.
export function CategoryTag({
  category,
  className = "",
}: {
  category: Category;
  className?: string;
}) {
  return (
    <span
      style={accentStyle(category.accent)}
      className={`flex max-w-full min-w-0 items-center gap-1.5 rounded-full border-2 border-(--accent) bg-white px-2.5 py-0.5 text-small font-bold text-navy ${className}`}
    >
      {createElement(categoryIcon(category.icon), {
        "aria-hidden": true,
        className: "size-3.5 flex-none",
      })}
      <span className="truncate">{category.name}</span>
    </span>
  );
}
