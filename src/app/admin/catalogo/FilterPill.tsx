import type { ComponentProps } from "react";

import { formatWholeNumber } from "@/catalog/price";

import { LoadingLink } from "./CatalogLoading";

const pill =
  "flex min-h-10 items-center gap-2 rounded-full border-2 py-1 pr-2 pl-4 font-bold transition-colors focus-ring";

// The count inside a pill: a small capsule that reads apart from the label.
function Count({ value, active }: { value: number; active: boolean }) {
  return (
    <span
      className={`min-w-7 rounded-full px-2 text-center text-small font-bold tabular-nums ${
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
  className = "",
  ...props
}: Omit<ComponentProps<typeof LoadingLink>, "children"> & {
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
      className={`${pill} ${look} ${className}`}
    >
      {label}
      <Count value={count} active={active} />
    </LoadingLink>
  );
}
