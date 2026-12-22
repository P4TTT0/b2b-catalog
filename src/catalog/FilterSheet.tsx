"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button, buttonClasses } from "@/ui/Button";

import type { CategoryNode } from "./categories";
import { FilterGroups } from "./FilterGroups";
import {
  activeFilterCount,
  applyChanges,
  hasFilters,
  NO_FILTERS,
  sortOptions,
  type ListingChanges,
  type ListingQuery,
} from "./listingQuery";
import { useListingNavigation } from "./ListingNavigation";
import { useListingCount } from "./useListingCount";

// A bottom sheet over a dimmed page. The dialog stays in the top layer, so it slides with a transition on translate
// that survives display changes (transition-discrete); reduced motion removes the slide.
const sheetClasses =
  "fixed inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none translate-y-full overflow-hidden rounded-t-lg border-0 border-t-2 bg-cream p-0 text-ink shadow-panel transition-[translate,display,overlay] transition-discrete duration-300 ease-out backdrop:bg-navy/55 backdrop:opacity-0 backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-300 open:translate-y-0 open:backdrop:opacity-100 starting:open:translate-y-full starting:open:backdrop:opacity-0 motion-reduce:transition-none motion-reduce:backdrop:transition-none lg:hidden";

// From this width the desktop panel replaces the sheet (Tailwind's lg).
const DESKTOP_QUERY = "(min-width: 64rem)";

// The phone's filters: a button that sticks under the header and opens a bottom sheet. Changes in the sheet are a
// draft; "Ver N productos" applies it, and closing it any other way discards it. The button says how many products
// the draft will show before it navigates. The draft starts from what the listing is going to show, so opening the
// sheet while a change loads does not undo it; the count compares with the served query, the one `total` belongs to.
export function FilterSheet({
  categories,
  query: served,
  total,
  canSeePrices,
}: {
  categories: CategoryNode[];
  query: ListingQuery;
  total: number;
  canSeePrices: boolean;
}) {
  const { query, go } = useListingNavigation();
  const titleId = useId();
  // showModal makes the page behind inert, traps focus and closes on Escape.
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(query);
  const count = useListingCount(draft, served, total, isOpen);
  const activeCount = activeFilterCount(query);

  // A modal sheet left open when the screen grows to the desktop layout would keep the page inert behind it.
  useEffect(() => {
    if (!isOpen) return;
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [isOpen]);

  const open = () => {
    setDraft(query);
    setIsOpen(true);
    dialog.current?.showModal();
  };
  const close = () => dialog.current?.close();
  // Explicit, so focus returning to the button does not depend on the browser doing it.
  const onClose = () => {
    setIsOpen(false);
    trigger.current?.focus();
  };
  const change = (changes: ListingChanges) =>
    setDraft((draft) => applyChanges(draft, changes));
  const apply = () => {
    go({ ...draft, page: 1 });
    close();
  };

  return (
    <>
      {/* The button floats over the products with no band behind it; the wrapper lets taps beside it through. z-20
          clears the cards' actions (z-10), which come later in the page, and stays under the header (z-30). */}
      <div className="pointer-events-none sticky top-[calc(var(--mobile-header-height)+var(--notice-height,0px))] z-20 py-2 lg:hidden *:pointer-events-auto">
        <button
          type="button"
          ref={trigger}
          onClick={open}
          className={`${buttonClasses("secondary")} w-full gap-2.5`}
        >
          <SlidersHorizontal aria-hidden="true" className="size-5" />
          Filtrar y ordenar{" "}
          {activeCount > 0 && (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full border-2 bg-celeste px-1 text-small font-bold text-navy">
              {activeCount}
              <span className="sr-only"> filtros activos</span>
            </span>
          )}
        </button>
      </div>

      {/* A click on the backdrop lands on the dialog itself, never on its content, which fills it. */}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={onClose}
        onClick={(event) => event.target === event.currentTarget && close()}
        className={sheetClasses}
      >
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center justify-between gap-4 px-4 pt-4 pb-2">
            <h2 id={titleId} className="text-xl font-bold text-navy">
              Filtrar y ordenar
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Cerrar"
              className="flex size-11 flex-none items-center justify-center rounded-md border-2 bg-white text-navy transition-[background-color,scale] duration-150 hover:bg-surface focus-ring active:scale-90"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div className="flex flex-col gap-4 overflow-y-auto px-4 py-2">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-small font-bold tracking-wide text-muted uppercase">
                Ordenar por
              </legend>
              <div className="flex flex-col rounded-md border-2 bg-white">
                {sortOptions(canSeePrices).map((option) => (
                  <SortRadio
                    key={option.value}
                    checked={draft.sort === option.value}
                    onSelect={() => change({ sort: option.value })}
                  >
                    {option.label}
                  </SortRadio>
                ))}
              </div>
            </fieldset>
            <FilterGroups
              categories={categories}
              filters={draft}
              onSelect={change}
            />
          </div>

          <div className="flex flex-col gap-3 border-t-2 border-divider px-4 pt-3 pb-4">
            {count === 0 && (
              <p
                role="status"
                className="rounded-md bg-warning-bg px-3 py-2 font-bold text-warning"
              >
                No hay productos con estos filtros. Quitá alguno.
              </p>
            )}
            <div className="flex gap-3">
              <Button
                variant="secondary"
                disabled={!hasFilters(draft)}
                onClick={() => change(NO_FILTERS)}
              >
                Limpiar
              </Button>
              <Button className="flex-1" disabled={count === 0} onClick={apply}>
                {typeof count === "number"
                  ? `Ver ${count} ${count === 1 ? "producto" : "productos"}`
                  : "Ver productos"}
              </Button>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}

// A native radio, so the arrow keys and the group semantics come for free; the row is its label.
function SortRadio({
  checked,
  onSelect,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  children: string;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 border-b-2 border-divider px-3 font-bold text-navy last:border-b-0 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-blue">
      <input
        type="radio"
        name="orden"
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`size-4 flex-none rounded-full border-2 ${checked ? "bg-navy" : "bg-white"}`}
      />
      {children}
    </label>
  );
}
