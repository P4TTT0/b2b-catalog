"use client";

import { ChevronDown } from "lucide-react";
import { useId } from "react";

import { sortOptions, type ListingSort } from "./listingQuery";
import { useListingNavigation } from "./ListingNavigation";

// A new order goes back to the first page.
export function SortSelect({ canSeePrices }: { canSeePrices: boolean }) {
  const { query, go } = useListingNavigation();
  const id = useId();

  return (
    <div className="flex w-full items-center gap-2.5 sm:w-auto">
      <label
        htmlFor={id}
        className="text-small font-bold whitespace-nowrap text-muted"
      >
        Ordenar por
      </label>
      <div className="relative min-w-0 flex-1">
        <select
          id={id}
          value={query.sort}
          onChange={(event) => go({ sort: event.target.value as ListingSort })}
          className="h-11 w-full cursor-pointer appearance-none rounded-md border-2 bg-white pr-10 pl-3.5 text-base font-bold text-navy focus-ring"
        >
          {sortOptions(canSeePrices).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4.5 -translate-y-1/2 text-navy"
        />
      </div>
    </div>
  );
}
