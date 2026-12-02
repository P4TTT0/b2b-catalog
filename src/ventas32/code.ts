// Ventas 32 stores codes padded with zeros to 10 characters ("0000033030") and shows them without ("33030"): the
// catalog uses the shown form. Codes with letters ("CU-0412") are only trimmed, since their zeros mean something.
export function normalizeCode(code: string) {
  const trimmed = code.trim();
  return /^\d+$/.test(trimmed) ? trimmed.replace(/^0+(?=\d)/, "") : trimmed;
}
