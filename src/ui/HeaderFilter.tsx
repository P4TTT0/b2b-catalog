"use client";

import { ChevronDown, X } from "lucide-react";
import { useId } from "react";

import { Picker, type PickerOption } from "./Picker";
import { SearchField } from "./SearchField";

// The filter of a table column, under its header label. The table does not know where the state lives: it shows the
// value it is given and reports a change; the caller keeps it (in the address) and filters on the server.
export type ColumnFilter =
  | {
      type: "text";
      // The accessible name, and the placeholder.
      label: string;
      value: string;
      // Cleans what is typed the same way the server cleans the value, so only a real change is reported.
      normalize: (typed: string) => string;
      // Called a moment after the last key, with "" when the text is cleared.
      onChange: (value: string) => void;
      pending?: boolean;
    }
  | {
      type: "options";
      label: string;
      options: PickerOption[];
      // The value of the chosen option, or undefined when the column is not filtered.
      value: string | undefined;
      onChange: (value: string | undefined) => void;
    };

const focus = "focus-ring";

export function HeaderFilter({ filter }: { filter: ColumnFilter }) {
  const id = useId();
  // The header's uppercase small print is not for the controls.
  return (
    <div className="mt-2 font-normal tracking-normal text-ink normal-case">
      {filter.type === "text" ? (
        <SearchField
          compact
          id={id}
          label={filter.label}
          value={filter.value}
          normalize={filter.normalize}
          onSearch={filter.onChange}
          pending={filter.pending}
        />
      ) : (
        <OptionsFilter filter={filter} />
      )}
    </div>
  );
}

function OptionsFilter({
  filter,
}: {
  filter: Extract<ColumnFilter, { type: "options" }>;
}) {
  const chosen = filter.options.find((option) => option.value === filter.value);
  return (
    <div className="relative">
      <Picker
        label={filter.label}
        options={filter.options}
        onPick={filter.onChange}
      >
        <button
          type="button"
          aria-label={`${filter.label}: ${chosen?.label ?? "Todos"}`}
          className={`h-10 w-full rounded-md border-2 border-navy pr-9 pl-2.5 text-left text-small ${
            chosen ? "bg-navy font-bold text-white" : "bg-white text-muted"
          } ${focus}`}
        >
          <span className="block truncate">{chosen?.label ?? "Todos"}</span>
        </button>
      </Picker>
      {chosen ? (
        <button
          type="button"
          aria-label={`Quitar el filtro de ${filter.label}`}
          onClick={() => filter.onChange(undefined)}
          className="absolute top-1/2 right-0.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-white hover:text-celeste focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-celeste"
        >
          <X aria-hidden="true" className="size-4.5" />
        </button>
      ) : (
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2.5 size-4.5 -translate-y-1/2 text-navy"
        />
      )}
    </div>
  );
}
