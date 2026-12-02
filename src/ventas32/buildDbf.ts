import { encodeCp850 } from "./cp850";

// Builds a small dBase III file for tests, so no real Ventas 32 data is ever kept in the repository.
export type TestField = {
  name: string;
  type: "C" | "N" | "D" | "L";
  length: number;
  decimals?: number;
};

export function buildDbf(
  fields: TestField[],
  rows: Record<string, string>[],
  { deleted = [] as number[], endMark = true } = {},
) {
  const recordLength = 1 + fields.reduce((sum, f) => sum + f.length, 0);
  const headerLength = 32 + fields.length * 32 + 1;
  const bytes = new Uint8Array(
    headerLength + rows.length * recordLength + (endMark ? 1 : 0),
  );
  const view = new DataView(bytes.buffer);
  bytes[0] = 0x03;
  view.setUint32(4, rows.length, true);
  view.setUint16(8, headerLength, true);
  view.setUint16(10, recordLength, true);
  fields.forEach((field, i) => {
    const at = 32 + i * 32;
    for (let c = 0; c < field.name.length; c++) {
      bytes[at + c] = field.name.charCodeAt(c);
    }
    bytes[at + 11] = field.type.charCodeAt(0);
    bytes[at + 16] = field.length;
    bytes[at + 17] = field.decimals ?? 0;
  });
  bytes[headerLength - 1] = 0x0d;
  rows.forEach((row, r) => {
    let at = headerLength + r * recordLength;
    bytes[at++] = deleted.includes(r) ? 0x2a : 0x20;
    for (const field of fields) {
      const text = row[field.name] ?? "";
      // Numbers are right aligned and the rest left aligned, like Clipper writes them.
      const padded =
        field.type === "N"
          ? text.padStart(field.length)
          : text.padEnd(field.length);
      for (let c = 0; c < field.length; c++) {
        bytes[at++] = encodeCp850(padded[c]);
      }
    }
  });
  if (endMark) bytes[bytes.length - 1] = 0x1a;
  return bytes;
}
