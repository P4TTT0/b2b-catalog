import { useEffect, useState } from "react";

import { countListing } from "./actions";
import { filtersKey, type ListingFilters } from "./listingQuery";

// How many products a draft would list, asked of the server as it changes. undefined while loading, null if the
// request failed. A draft equal to the current listing needs no request: its count is the listing's total. A slow
// answer for an older draft is ignored, so the count always belongs to the draft on screen.
export function useListingCount(
  draft: ListingFilters,
  current: ListingFilters,
  total: number,
  enabled: boolean,
) {
  const [fetched, setFetched] = useState<{
    key: string;
    count: number | null;
  }>();
  const key = filtersKey(draft);
  const unchanged = key === filtersKey(current);

  useEffect(() => {
    if (!enabled || unchanged) return;
    let stale = false;
    countListing({
      slug: draft.slug,
      q: draft.q,
      offers: draft.offers,
      news: draft.news,
    })
      .then((count) => !stale && setFetched({ key, count }))
      .catch(() => !stale && setFetched({ key, count: null }));
    return () => {
      stale = true;
    };
  }, [enabled, unchanged, key, draft.slug, draft.q, draft.offers, draft.news]);

  if (unchanged) return total;
  return fetched?.key === key ? fetched.count : undefined;
}
