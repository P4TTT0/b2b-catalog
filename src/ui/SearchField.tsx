"use client";

import { LoaderCircle, Search, X } from "lucide-react";
import { useEffect, useState } from "react";

const SEARCH_DELAY_MS = 300;

const focus = "focus-ring";

// The search of every list: it applies on its own a moment after the last key, with no submit button, and the X
// clears it. `value` is the search the URL carries, already normalized; `normalize` cleans what is typed the same way,
// so only a real change is applied. A spinner takes the X's place while the new results load.
export function SearchField({
  id,
  label,
  value,
  normalize,
  onSearch,
  pending = false,
  compact = false,
}: {
  id: string;
  // Both the placeholder and the (visually hidden) label.
  label: string;
  value: string;
  normalize: (typed: string) => string;
  onSearch: (search: string) => void;
  pending?: boolean;
  // A smaller field that fills its container, for a table header.
  compact?: boolean;
}) {
  const [typed, setTyped] = useState(value);
  const [served, setServed] = useState(value);
  // The searches this field applied that the URL has not reached yet, oldest first.
  const [asked, setAsked] = useState<string[]>([]);

  if (served !== value) {
    setServed(value);
    const index = asked.indexOf(value);
    if (index >= 0) {
      // A search of this field arrived, maybe after more keys: what is typed stays.
      setAsked(asked.slice(index + 1));
    } else {
      // The URL moved on its own (back button, another link): the field follows it.
      setAsked([]);
      if (normalize(typed) !== value) setTyped(value);
    }
  }

  useEffect(() => {
    const wanted = normalize(typed);
    if (wanted === value) return;
    const timer = setTimeout(() => {
      setAsked((pending) => [...pending, wanted]);
      onSearch(wanted);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed, value, normalize, onSearch]);

  return (
    <div className={`relative min-w-0 ${compact ? "" : "flex-1 basis-72"}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted"
      />
      <input
        id={id}
        type="search"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        placeholder={label}
        autoComplete="off"
        className={`${compact ? "h-10 pl-9 text-small" : "h-12 pl-11 text-body"} w-full rounded-md border-2 border-navy bg-white pr-12 text-ink placeholder:text-muted [&::-webkit-search-cancel-button]:hidden ${focus}`}
      />
      {pending ? (
        <LoaderCircle
          aria-hidden="true"
          className="absolute top-1/2 right-3.5 size-5 -translate-y-1/2 animate-spin text-muted motion-reduce:animate-none"
        />
      ) : (
        typed && (
          <button
            type="button"
            aria-label="Borrar la búsqueda"
            onClick={() => setTyped("")}
            className={`absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-navy ${focus}`}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        )
      )}
    </div>
  );
}
