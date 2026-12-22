import type { ComponentProps } from "react";

import { formatWholeNumber } from "@/catalog/price";

import { LoadingLink } from "./CatalogLoading";

const pill =
  "flex min-h-8 items-center gap-1.5 rounded-full border-2 py-0.5 pr-1 pl-3 text-product transition-colors focus-ring";

// The count inside a pill: a small capsule that reads apart from the label.
function Count({ value, active }: { value: number; active: boolean }) {
  return (
    <span
      className={`min-w-6 rounded-full px-1.5 text-center text-small font-bold tabular-nums ${
        active ? "bg-white text-navy" : "bg-surface text-muted"
      }`}
    >
      {formatWholeNumber(value)}
    </span>
  );
}

// A filter of a list, as a link to its view with how many rows it holds. The rest of the props (and the ref) go to the
// link, so a hint can wrap it.
export function FilterPill({
  href,
  label,
  count,
  active,
  ...props
}: Omit<ComponentProps<typeof LoadingLink>, "children" | "className"> & {
  href: string;
  label: string;
  count: number;
  active: boolean;
}) {
  const look = active
    ? "border-navy bg-navy text-white"
    : "border-navy bg-white text-navy hover:bg-surface";
  return (
    <LoadingLink
      {...props}
      href={href}
      aria-current={active ? "page" : undefined}
      className={`${pill} ${look}`}
    >
      {label}
      <Count value={count} active={active} />
    </LoadingLink>
  );
}
