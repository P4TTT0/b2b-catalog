import { normalizeCode } from "./code";
import { DbfError, parseDbf } from "./dbf";

export const ARTICLE_FILE = "FTGVAR00";
export const RUBRO_FILE = "FTFFCC00";
export const SUBRUBRO_FILE = "FTFFCCSR";

// FTFFCC00 holds several kinds of code tables; the rows with this CTRG are the rubros.
const RUBRO_KIND = "R";

type VentasProduct = {
  code: string;
  name: string;
  rubro_code: string | null;
  rubro_name: string | null;
  subrubro_code: string | null;
  subrubro_name: string | null;
  is_listed: boolean;
};

// "0003" -> "3": the rubro and subrubro codes are stored as plain numeric text. Blank when the article has none.
function numericCode(value: string) {
  const code = normalizeCode(value);
  return /^\d+$/.test(code) ? code : null;
}

// A row without a numeric code is skipped: it would otherwise name every article that has no rubro or subrubro.
function readNames(rows: { CCON: string; DLNG: string }[]) {
  const names = new Map<string, string>();
  for (const row of rows) {
    const code = numericCode(row.CCON);
    if (code) names.set(code, row.DLNG);
  }
  return names;
}

// The articles with the name of their rubro and subrubro resolved. A product is listed when it is active and
// EN_LISTA is 'S'. The name is DESC: DESCL is not kept in step when a code is reused. A code that appears twice keeps
// the later row and is counted in `duplicates`; a row with a blank code or name is skipped and counted in `invalid`,
// so one bad row does not stop the others. A file with no usable article is refused: it is not the article file.
export function readArticles(
  articles: Uint8Array,
  rubros: Uint8Array,
  subrubros: Uint8Array,
) {
  const rubroNames = readNames(
    parseDbf(rubros, {
      CTRG: { type: "C", length: 1 },
      CCON: { type: "N", length: 4 },
      DLNG: { type: "C", length: 20 },
    }).filter((r) => r.CTRG === RUBRO_KIND),
  );
  const subrubroNames = readNames(
    parseDbf(subrubros, {
      CCON: { type: "N", length: 6 },
      DLNG: { type: "C", length: 50 },
    }),
  );
  const rows = parseDbf(articles, {
    CODIGO: { type: "C", length: 10 },
    DESC: { type: "C", length: 35 },
    RUBRO: { type: "N", length: 4 },
    SRUBRO: { type: "N", length: 6 },
    EN_LISTA: { type: "C", length: 1 },
    ACTIVO: { type: "L", length: 1 },
  });

  // Keyed by the lowercase code, like the database matches them.
  const byCode = new Map<string, VentasProduct>();
  let duplicates = 0;
  let invalid = 0;
  for (const row of rows) {
    const code = normalizeCode(row.CODIGO);
    if (!code || !row.DESC) {
      invalid++;
      continue;
    }
    const key = code.toLowerCase();
    if (byCode.has(key)) duplicates++;
    const rubro = numericCode(row.RUBRO);
    const subrubro = numericCode(row.SRUBRO);
    byCode.set(key, {
      code,
      name: row.DESC,
      rubro_code: rubro,
      rubro_name: (rubro && rubroNames.get(rubro)) || null,
      subrubro_code: subrubro,
      subrubro_name: (subrubro && subrubroNames.get(subrubro)) || null,
      is_listed: row.ACTIVO.toUpperCase() === "T" && row.EN_LISTA === "S",
    });
  }
  if (byCode.size === 0) {
    throw new DbfError("The file has no usable articles");
  }
  return { products: [...byCode.values()], duplicates, invalid };
}
