// The admin's search, safe inside a PostgREST or() filter: only letters, digits, spaces and dashes, so no comma,
// parenthesis or wildcard changes the filter. Trimmed and cut to length.
export function clientSearch(value: string) {
  return value
    .replace(/[^\p{L}\p{N} -]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}
