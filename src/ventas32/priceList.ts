import { normalizeCode } from "./code";
import { DbfError, parseDbf } from "./dbf";

export const PRICE_FILE = "FRGVLP00";

// Ventas 32 keeps one row per price list and code. List 1 is the current one; the others are old prices that we ignore.
const CURRENT_LIST = 1;

// The database column is numeric(12, 2): a price from 1e10 on would abort the whole update.
const MAX_PRICE = 1e10;

type VentasPrice = { code: string; price: number };

// The prices of the current list, by normalized code. A code that appears twice keeps its latest FECHA_MOD (the later
// row when the dates tie); `duplicates` counts the rows dropped that way. A row with a blank code or a price the
// database cannot hold is skipped and counted in `invalid`, so one bad row does not stop the others. A file with no
// usable row of the list is refused: it is not the price file.
export function readPriceList(bytes: Uint8Array) {
  const rows = parseDbf(bytes, {
    CLISTA: { type: "N", length: 4 },
    CODIGO: { type: "C", length: 10 },
    FECHA_MOD: { type: "D", length: 8 },
    VENTAU: { type: "N", length: 16 },
  });

  const latest = new Map<string, { price: number; modified: string }>();
  let duplicates = 0;
  let invalid = 0;
  for (const row of rows) {
    if (Number(row.CLISTA) !== CURRENT_LIST) continue;
    const code = normalizeCode(row.CODIGO);
    const price = Number(row.VENTAU);
    if (!code || !Number.isFinite(price) || price >= MAX_PRICE) {
      invalid++;
      continue;
    }
    const previous = latest.get(code);
    if (previous) duplicates++;
    // YYYYMMDD compares as text; an empty date loses against any real one.
    if (!previous || row.FECHA_MOD >= previous.modified) {
      latest.set(code, { price, modified: row.FECHA_MOD });
    }
  }
  if (latest.size === 0) {
    throw new DbfError("The file has no usable prices for list 1");
  }
  const prices: VentasPrice[] = [...latest].map(([code, { price }]) => ({
    code,
    price,
  }));
  return { prices, duplicates, invalid };
}
