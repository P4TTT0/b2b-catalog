// Rows that fit on the note's first page (it has the header) and on each following one.
const FIRST_PAGE_ROWS = 25;
const NEXT_PAGE_ROWS = 32;
// Characters of a description per printed line, a bit under the real figure: a long name is counted as taking more
// rows than it does, which leaves a few filler rows short instead of spilling a blank page.
const CHARS_PER_ROW = 75;
// The client's note sits in the client box on the first page, in a column (next to its label) about as wide as a
// description's, so a line holds a similar number of characters. 70 is a little under that, on purpose: overestimating
// the rows is the safe direction (a few filler rows short), while underestimating would spill a blank trailing page.
// A printed line of it takes about 3/4 of a table row, and the box adds the padding of one more.
const NOTE_CHARS_PER_LINE = 70;
const NOTE_ROWS_PER_LINE = 0.75;

// Table rows the note takes on the first page, counted a bit over, like the descriptions: 0 without a note.
function noteRowCount(note: string | undefined) {
  if (!note) return 0;
  const printedLines = note
    .split("\n")
    .reduce(
      (sum, line) =>
        sum + Math.max(1, Math.ceil(line.length / NOTE_CHARS_PER_LINE)),
      0,
    );
  return 1 + Math.ceil(printedLines * NOTE_ROWS_PER_LINE);
}

// Blank rows that fill the rest of the last page, so the distributor can add lines by hand. The note takes room on the
// first page, so it counts as rows used.
export function fillerRowCount(descriptions: string[], note?: string) {
  const used = descriptions.reduce(
    (sum, text) => sum + Math.max(1, Math.ceil(text.length / CHARS_PER_ROW)),
    noteRowCount(note),
  );
  if (used < FIRST_PAGE_ROWS) return FIRST_PAGE_ROWS - used;
  const onLastPage = (used - FIRST_PAGE_ROWS) % NEXT_PAGE_ROWS;
  return onLastPage === 0 ? 0 : NEXT_PAGE_ROWS - onLastPage;
}
