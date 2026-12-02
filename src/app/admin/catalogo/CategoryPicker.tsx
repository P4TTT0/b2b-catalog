"use client";

import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";

import { Picker, type PickerOption } from "@/ui/Picker";

import {
  categoryPath,
  type CategoryChoice,
} from "./categorias/categoryChoices";

const focus = "focus-ring";

function optionsOf(choices: CategoryChoice[]): PickerOption[] {
  return choices.map((choice) => ({
    value: choice.id,
    label: choice.name,
    note: choice.parent ? `en ${choice.parent}` : "categoría",
  }));
}

// The searchable list of categories and subcategories: typing narrows it, and each option says which it is.
function CategoryList({
  choices,
  label,
  onPick,
  children,
}: {
  choices: CategoryChoice[];
  label: string;
  onPick: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <Picker
      label={label}
      placeholder="Buscar categoría…"
      emptyText="No hay categorías con ese nombre."
      options={optionsOf(choices)}
      onPick={onPick}
    >
      {children}
    </Picker>
  );
}

// The category field of a form: looks like a select, opens the searchable list. `name` makes the choice part of the
// form. The label sits above the button, with `help` beside it.
export function CategoryPicker({
  label,
  name,
  choices,
  value,
  onChange,
  help,
}: {
  label: string;
  name: string;
  choices: CategoryChoice[];
  value: string;
  onChange: (id: string) => void;
  help?: ReactNode;
}) {
  const labelId = useId();
  const valueId = useId();
  const chosen = choices.find((choice) => choice.id === value);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <span id={labelId} className="font-bold">
          {label}
        </span>
        {help}
      </div>
      <input type="hidden" name={name} value={value} />
      <CategoryList choices={choices} label={label} onPick={onChange}>
        <button
          type="button"
          aria-labelledby={`${labelId} ${valueId}`}
          className={`relative h-13 w-full rounded-md border-2 border-navy bg-white pr-11 pl-3.5 text-left text-body ${focus}`}
        >
          <span
            id={valueId}
            className={`block truncate ${chosen ? "text-ink" : "text-muted"}`}
          >
            {chosen ? categoryPath(chosen) : "Elegí una categoría"}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-navy"
          />
        </button>
      </CategoryList>
    </div>
  );
}

// The same list behind a white button for the navy selection bar: choosing applies the category to the selection.
export function CategoryPickerButton({
  label,
  choices,
  onPick,
  disabled,
}: {
  label: string;
  choices: CategoryChoice[];
  onPick: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <CategoryList choices={choices} label={label} onPick={onPick}>
      <button
        type="button"
        disabled={disabled}
        className={`flex min-h-11 items-center gap-2 rounded-md border-2 border-white bg-white px-3.5 font-bold text-navy disabled:cursor-not-allowed disabled:opacity-60 ${focus}`}
      >
        {label}
        <ChevronDown aria-hidden="true" className="size-4.5" />
      </button>
    </CategoryList>
  );
}

// The value of "Todas las categorías": the picker has no empty option value.
const ALL = "__all";

type FilterCategory = { slug: string; name: string; depth: 0 | 1 };

// The category filter of a list, with the same searchable list as the form: "Todas las categorías", then each category
// as "Todo <Categoría>" (it and its subcategories) followed by its subcategories. The value is a slug, "" for all.
export function CategoryFilter({
  label,
  categories,
  value,
  onChange,
  className = "",
}: {
  // The accessible name.
  label: string;
  categories: FilterCategory[];
  value: string;
  onChange: (slug: string) => void;
  className?: string;
}) {
  let parent = "";
  const options: PickerOption[] = [
    { value: ALL, label: "Todas las categorías" },
  ];
  const paths = new Map<string, string>([[ALL, "Todas las categorías"]]);
  for (const category of categories) {
    if (category.depth === 0) {
      parent = category.name;
      options.push({
        value: category.slug,
        label: `Todo ${category.name}`,
        note: "con subcategorías",
      });
      paths.set(category.slug, `Todo ${category.name}`);
    } else {
      options.push({
        value: category.slug,
        label: category.name,
        note: `en ${parent}`,
      });
      paths.set(category.slug, `${parent} › ${category.name}`);
    }
  }
  const shown = paths.get(value || ALL) ?? paths.get(ALL)!;

  return (
    <div className={`min-w-0 ${className}`}>
      <Picker
        label={label}
        placeholder="Buscar categoría…"
        emptyText="No hay categorías con ese nombre."
        options={options}
        onPick={(picked) => onChange(picked === ALL ? "" : picked)}
      >
        <button
          type="button"
          aria-label={`${label}: ${shown}`}
          className={`relative h-12 w-full rounded-md border-2 border-navy bg-white pr-11 pl-3.5 text-left text-body ${focus}`}
        >
          <span className="block truncate text-ink">{shown}</span>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-navy"
          />
        </button>
      </Picker>
    </div>
  );
}
