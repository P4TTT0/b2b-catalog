"use client";

import { createElement } from "react";

import {
  CATEGORY_ACCENTS,
  CATEGORY_ICONS,
  accentStyle,
  categoryIcon,
  type CategoryAccentKey,
  type CategoryIconKey,
} from "@/catalog/categoryStyle";
import { Picker, type PickerOption } from "@/ui/Picker";

import type { CategoryStyle } from "./treeLevel";

const iconKeys = Object.keys(CATEGORY_ICONS) as CategoryIconKey[];
const accentKeys = Object.keys(CATEGORY_ACCENTS) as CategoryAccentKey[];

const swatch = (accent: CategoryAccentKey) => (
  <span
    aria-hidden="true"
    style={accentStyle(accent)}
    className="size-5 rounded-full border-2 bg-(--accent)"
  />
);

const iconOptions: PickerOption[] = iconKeys.map((key) => ({
  value: key,
  label: CATEGORY_ICONS[key].label,
  leading: createElement(categoryIcon(key), {
    "aria-hidden": true,
    className: "size-5 text-navy",
  }),
}));

const accentOptions: PickerOption[] = accentKeys.map((key) => ({
  value: key,
  label: CATEGORY_ACCENTS[key].label,
  leading: swatch(key),
}));

const trigger =
  "flex size-9 flex-none items-center justify-center rounded-sm border-2 bg-white text-navy focus-ring";

// The icon and the color of a top-level category: two buttons, each opening its list. Same look as the category's
// square in the site's menus.
export function CategoryStyleFields({
  name,
  icon,
  accent,
  onChange,
}: {
  name: string;
  icon: CategoryIconKey;
  accent: CategoryAccentKey;
  onChange: (style: CategoryStyle) => void;
}) {
  return (
    <div className="mr-1 flex flex-none items-center gap-2">
      <Picker
        label={`Ícono de ${name}`}
        placeholder="Buscar ícono…"
        emptyText="No hay íconos con ese nombre."
        options={iconOptions}
        onPick={(key) => onChange({ icon: key as CategoryIconKey })}
      >
        <button
          type="button"
          aria-label={`Ícono de ${name}: ${CATEGORY_ICONS[icon].label}`}
          style={accentStyle(accent)}
          className={`${trigger} shadow-[3px_3px_0_var(--accent)]`}
        >
          {createElement(categoryIcon(icon), {
            "aria-hidden": true,
            className: "size-4.5",
          })}
        </button>
      </Picker>
      <Picker
        label={`Color de ${name}`}
        placeholder="Buscar color…"
        emptyText="No hay colores con ese nombre."
        options={accentOptions}
        onPick={(key) => onChange({ accent: key as CategoryAccentKey })}
      >
        <button
          type="button"
          aria-label={`Color de ${name}: ${CATEGORY_ACCENTS[accent].label}`}
          className={trigger}
        >
          {swatch(accent)}
        </button>
      </Picker>
    </div>
  );
}
