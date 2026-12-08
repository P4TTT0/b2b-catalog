"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

// The Navigation API (not yet in TypeScript's DOM types). Its entries are only this site's, so an entry before the
// current one is a page of the store.
type NavigationHistory = { currentEntry: { index: number } | null };

function cameFromTheStore() {
  const navigation = (window as { navigation?: NavigationHistory }).navigation;
  return (navigation?.currentEntry?.index ?? 0) > 0;
}

// Goes back in the history when the visitor came from a page of the store, so the listing comes back with its filters
// and at the same scroll. Otherwise (a shared link, a new tab, a browser without the Navigation API) it is a plain
// link to the fallback.
export function BackLink({ fallback }: { fallback: string }) {
  return (
    <Link
      href={fallback}
      onClick={(event) => {
        if (
          event.button === 0 &&
          !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) &&
          cameFromTheStore()
        ) {
          event.preventDefault();
          history.back();
        }
      }}
      className="-my-3 inline-flex items-center gap-1.5 py-3 font-bold text-navy transition-colors hover:text-blue"
    >
      <ArrowLeft aria-hidden="true" className="size-4.5" />
      Volver
    </Link>
  );
}
