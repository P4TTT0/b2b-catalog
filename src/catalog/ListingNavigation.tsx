"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useOptimistic,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from "react";

import {
  applyChanges,
  listingHref,
  type ListingChanges,
  type ListingQuery,
} from "./listingQuery";
import type { PageLinkProps } from "./Pagination";

type Navigation = {
  // What the listing is going to show: the change is in it before the server answers.
  query: ListingQuery;
  pending: boolean;
  go: (changes: ListingChanges) => void;
};

const NavigationContext = createContext<Navigation | null>(null);

export function useListingNavigation() {
  const navigation = use(NavigationContext);
  if (!navigation) throw new Error("Outside of a ListingNavigation");
  return navigation;
}

// Any change goes back to the first page, unless it is the page itself.
const changed = (query: ListingQuery, changes: ListingChanges) =>
  applyChanges({ ...query, page: 1 }, changes);

// Owns every change of the listing (category, switches, order, page). It runs as a transition, so the results on
// screen stay until the new ones arrive instead of giving way to the loading skeleton, and `query` already shows the
// change meanwhile. The route's Suspense boundary must sit in a layout: inside the page, a new category remounts it
// and the skeleton comes back.
export function ListingNavigation({
  query: served,
  children,
}: {
  query: ListingQuery;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useOptimistic(served);

  const go = (changes: ListingChanges) => {
    const next = changed(query, changes);
    startTransition(() => {
      setQuery(next);
      router.push(listingHref(next));
    });
  };

  return (
    <NavigationContext value={{ query, pending, go }}>
      {children}
    </NavigationContext>
  );
}

// A link to the listing with a change applied. A plain click goes through `go`; a click with a modifier (new tab or
// window) is the browser's, with the address, and a middle click never fires click. The link owns its click and
// always opens in place, so it takes neither onClick nor target.
export function ListingLink({
  changes,
  ...props
}: { changes: ListingChanges } & Omit<
  ComponentProps<typeof Link>,
  "href" | "onClick" | "target"
>) {
  const { query, go } = useListingNavigation();
  return (
    <Link
      {...props}
      href={listingHref(changed(query, changes))}
      onClick={(event) => {
        if (
          event.button === 0 &&
          !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        ) {
          event.preventDefault();
          go(changes);
        }
      }}
    />
  );
}

// The pagination's link in the listing: a page change keeps the results on screen like any other change.
export function ListingPageLink({ page, ...props }: PageLinkProps) {
  return <ListingLink changes={{ page }} {...props} />;
}

// The results while a change loads: the old ones stay, dimmed, with a spinner that follows the viewport (the change
// may come from the pagination, at the bottom). The text is for screen readers, in a status that is always there so
// its change gets announced.
export function ListingResults({ children }: { children: ReactNode }) {
  const { pending } = useListingNavigation();
  return (
    <div aria-busy={pending} className="relative">
      <p role="status" className="sr-only">
        {pending && "Actualizando los resultados…"}
      </p>
      {pending && (
        <div
          aria-hidden="true"
          className="pointer-events-none sticky top-1/2 z-10 h-0"
        >
          <LoaderCircle className="absolute left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 animate-spin text-navy motion-reduce:animate-none" />
        </div>
      )}
      <div
        className={`flex flex-col gap-6 transition-opacity duration-150 motion-reduce:transition-none ${
          pending ? "opacity-50" : ""
        }`}
      >
        {children}
      </div>
    </div>
  );
}
