"use client";

import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Search } from "lucide-react";
import { useContext, useState, type ReactNode } from "react";

import { searchWords } from "@/catalog/search";

import { HintContainerContext } from "./ActionHint";

export type PickerOption = {
  value: string;
  label: string;
  // Muted, on the right: where the option is today.
  note?: string;
  // Before the label: an icon or a color swatch.
  leading?: ReactNode;
};

// The options shown at once: the search narrows the rest.
const MAX_OPTIONS = 50;

// A button that opens a searchable list and picks one option from it. The search field takes the focus on open, the
// arrows move through the options, Enter picks and Escape closes, giving the focus back to the button. Typing ignores
// case and accents. `children` is the button: one element that takes a ref and props.
export function Picker({
  label,
  placeholder = "Buscar…",
  emptyText = "No hay resultados.",
  options,
  onPick,
  children,
}: {
  // The accessible name of the panel and its list.
  label: string;
  placeholder?: string;
  emptyText?: string;
  options: PickerOption[];
  onPick: (value: string) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  // Inside a modal dialog the panel must be drawn in the dialog too: the rest of the page is inert.
  const container = useContext(HintContainerContext);

  const words = searchWords(search);
  const matching = options.filter((option) => {
    const haystack = searchWords(`${option.label} ${option.note ?? ""}`).join(
      " ",
    );
    return words.every((word) => haystack.includes(word));
  });
  const shown = matching.slice(0, MAX_OPTIONS);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Content
          aria-label={label}
          align="end"
          sideOffset={8}
          collisionBoundary={container ?? undefined}
          collisionPadding={container ? 8 : 12}
          className="z-50 w-[min(32.5rem,var(--radix-popover-content-available-width))] rounded-md border-2 bg-white p-2 shadow-hard-sm"
        >
          <Command shouldFilter={false} label={label}>
            <div className="flex h-11 items-center gap-2 border-b-[1.5px] border-divider px-2.5 text-muted">
              <Search aria-hidden="true" className="size-4.5 flex-none" />
              <Command.Input
                aria-label={placeholder}
                placeholder={placeholder}
                value={search}
                onValueChange={setSearch}
                className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
              />
            </div>
            <Command.List
              aria-label={label}
              className="mt-1.5 max-h-72 overflow-y-auto"
            >
              {shown.map((option) => (
                <Command.Item
                  key={option.value}
                  value={option.value}
                  onSelect={() => {
                    onPick(option.value);
                    setOpen(false);
                    setSearch("");
                  }}
                  className="flex cursor-pointer items-baseline gap-2.5 rounded-sm px-3 py-2.5 data-[selected=true]:bg-celeste/15"
                >
                  {option.leading && (
                    <span className="flex flex-none self-center">
                      {option.leading}
                    </span>
                  )}
                  <span className="font-semibold text-ink">{option.label}</span>
                  {option.note && (
                    <span className="ml-auto text-small whitespace-nowrap text-muted">
                      {option.note}
                    </span>
                  )}
                </Command.Item>
              ))}
            </Command.List>
            {matching.length === 0 && (
              <p role="status" className="px-3 py-3 text-small text-muted">
                {emptyText}
              </p>
            )}
            {matching.length > MAX_OPTIONS && (
              <p className="px-3 py-2 text-small text-muted">
                Hay {matching.length - MAX_OPTIONS} más: escribí para acotar.
              </p>
            )}
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
