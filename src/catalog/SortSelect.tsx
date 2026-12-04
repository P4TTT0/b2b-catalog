"use client";

import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";

import { sortOptions } from "./listingQuery";
import { useListingNavigation } from "./ListingNavigation";

// A list in the admin pickers' panel instead of a native select, whose open list the browser draws in its own style.
// The list takes the focus on open, starting on the current order: the arrows move, Enter picks, Escape closes.
// A new order goes back to the first page.
export function SortSelect({ canSeePrices }: { canSeePrices: boolean }) {
  const { query, go } = useListingNavigation();
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const panelId = useId();
  const options = sortOptions(canSeePrices);
  const current = options.find((option) => option.value === query.sort);

  return (
    <div className="flex w-full items-center gap-2.5 sm:w-auto">
      <label
        htmlFor={id}
        className="text-small font-bold whitespace-nowrap text-muted"
      >
        Ordenar por
      </label>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-haspopup="listbox"
            aria-controls={panelId}
            aria-expanded={open}
            className="flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-md border-2 bg-white pr-3 pl-3.5 text-base font-bold text-navy focus-ring sm:min-w-52"
          >
            <span className="truncate">{current?.label}</span>
            <ChevronDown
              aria-hidden="true"
              className={`size-4.5 flex-none transition-transform duration-150 ${open ? "rotate-180" : ""}`}
            />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            id={panelId}
            align="end"
            sideOffset={8}
            collisionPadding={12}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              list.current?.focus();
            }}
            className="z-50 min-w-(--radix-popover-trigger-width) rounded-md border-2 bg-white p-2 shadow-hard-sm"
          >
            <Command
              ref={list}
              tabIndex={-1}
              label="Ordenar por"
              defaultValue={query.sort}
              className="outline-none"
            >
              <Command.List label="Ordenar por">
                {options.map((option) => (
                  <Command.Item
                    key={option.value}
                    value={option.value}
                    onSelect={() => {
                      setOpen(false);
                      if (option.value !== query.sort)
                        go({ sort: option.value });
                    }}
                    className="flex cursor-pointer items-center justify-between gap-4 rounded-sm px-3 py-2.5 font-semibold whitespace-nowrap text-ink data-[selected=true]:bg-celeste/15"
                  >
                    {option.label}
                    {option.value === query.sort && (
                      <Check
                        aria-hidden="true"
                        className="size-4.5 flex-none text-navy"
                      />
                    )}
                  </Command.Item>
                ))}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
