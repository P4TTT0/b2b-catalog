// The longest search kept from the URL; anything longer is cut, never sent whole to the database.
export const MAX_SEARCH_LENGTH = 100;
const MAX_WORDS = 6;

// The search the URL carries, trimmed and cut to length. undefined when it has no word to search ("", "%%").
export function searchFrom(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const search = value.trim().slice(0, MAX_SEARCH_LENGTH);
  return searchWords(search).length > 0 ? search : undefined;
}

// The words to match against public.search_text, normalized the same way: lowercase and without accents. Only
// letters, digits and dashes (product codes) are kept, so no LIKE or PostgREST wildcard reaches the database. A word
// needs a letter or a digit: a lone dash would match almost every code.
export function searchWords(search: string): string[] {
  return search
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, " ")
    .split(" ")
    .filter((word) => /[a-z0-9]/.test(word))
    .slice(0, MAX_WORDS);
}
