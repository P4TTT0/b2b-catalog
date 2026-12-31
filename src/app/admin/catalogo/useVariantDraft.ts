"use client";

import { useState } from "react";

import type { CatalogResult } from "./actions";
import { draftMemory, useDraftSave } from "./useDraftSave";
import { saveProductVariants } from "./variantActions";

export type Variant = { id: string; name: string; soldOut: boolean };

// The whole list as the admin left it, and the ones deleted from it. Null while there is nothing to save.
type Draft = { list: Variant[]; removed: string[] } | null;

const memory = draftMemory<Draft>();

const keyOf = (variants: Variant[]) =>
  JSON.stringify(variants.map(({ id, name, soldOut }) => [id, name, soldOut]));

// The variants of a product while its panel is open: every change only shows on the screen until save().
export function useVariantDraft(code: string, saved: Variant[]) {
  const [draft, setDraft] = useState<Draft>(
    () => memory.failed.get(code) ?? null,
  );
  // One that arrived from somewhere else meanwhile goes last, as the save puts it.
  const known = new Set(draft?.list.map((variant) => variant.id));
  const variants = draft
    ? [
        ...draft.list,
        ...saved.filter(
          ({ id }) => !known.has(id) && !draft.removed.includes(id),
        ),
      ]
    : saved;
  const { dirty, save: run } = useDraftSave<Draft>({
    code,
    memory,
    draft,
    empty: null,
    setDraft,
    key: keyOf(variants),
    listed: keyOf(saved),
  });

  function change(list: Variant[]) {
    const kept = new Set(list.map((variant) => variant.id));
    const gone = variants.map(({ id }) => id).filter((id) => !kept.has(id));
    setDraft({ list, removed: [...(draft?.removed ?? []), ...gone] });
  }

  function save(describe: (failure: CatalogResult) => CatalogResult) {
    if (!dirty) return;
    run(
      () => saveProductVariants(code, variants, draft?.removed ?? []),
      describe,
    );
  }

  return { variants, dirty, change, save };
}
