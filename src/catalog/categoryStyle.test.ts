import { expect, it } from "vitest";

import {
  CATEGORY_ACCENTS,
  CATEGORY_ICONS,
  accentStyle,
  categoryIcon,
  isCategoryAccent,
  isCategoryIcon,
} from "./categoryStyle";

it("gives every icon key its own icon, and every accent its own color", () => {
  const icons = Object.keys(CATEGORY_ICONS) as (keyof typeof CATEGORY_ICONS)[];
  expect(new Set(icons.map(categoryIcon)).size).toBe(icons.length);
  const colors = Object.values(CATEGORY_ACCENTS).map((a) => a.color);
  expect(new Set(colors).size).toBe(colors.length);
});

it("turns an accent key into the --accent custom property", () => {
  expect(accentStyle("pink")).toEqual({
    "--accent": "var(--color-accent-pink)",
  });
});

it("recognizes only the keys of the catalog", () => {
  expect(isCategoryIcon("gift")).toBe(true);
  expect(isCategoryIcon("toString")).toBe(false);
  expect(isCategoryIcon(undefined)).toBe(false);
  expect(isCategoryAccent("sky")).toBe(true);
  expect(isCategoryAccent("red")).toBe(false);
});
