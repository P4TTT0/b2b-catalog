export const BLANK_NAME = "Escribí un nombre.";
export const DUPLICATE_VARIANT = "Ya hay una variante con ese nombre.";
const DUPLICATE_CATEGORY = "Ya hay una categoría con ese nombre.";

// A name the admin types: not blank, and not one that its neighbors (the others of the same product or the same level)
// already use. Compared as stored, trimmed: the database refuses the exact repeats of a variant, and for categories
// the check is only to avoid two that look the same in the list.
function nameError(name: string, others: string[], duplicate: string) {
  const trimmed = name.trim();
  if (!trimmed) return BLANK_NAME;
  if (others.includes(trimmed)) return duplicate;
  return null;
}

export const variantNameError = (name: string, others: string[]) =>
  nameError(name, others, DUPLICATE_VARIANT);

export const categoryNameError = (name: string, others: string[]) =>
  nameError(name, others, DUPLICATE_CATEGORY);
