// Rows that fit on the note's first page (it has the header) and on each following one.
const FIRST_PAGE_ROWS = 25;
const NEXT_PAGE_ROWS = 32;
// Characters of a description per printed line, a bit under the real figure: a long name is counted as taking more
// rows than it does, which leaves a few filler rows short instead of spilling a blank page.
const CHARS_PER_ROW = 75;

// Blank rows that fill the rest of the last page, so the distributor can add lines by hand.
export function fillerRowCount(descriptions: string[]) {
  const used = descriptions.reduce(
    (sum, text) => sum + Math.max(1, Math.ceil(text.length / CHARS_PER_ROW)),
    0,
  );
  if (used < FIRST_PAGE_ROWS) return FIRST_PAGE_ROWS - used;
  const onLastPage = (used - FIRST_PAGE_ROWS) % NEXT_PAGE_ROWS;
  return onLastPage === 0 ? 0 : NEXT_PAGE_ROWS - onLastPage;
}
