import { expect, test } from "vitest";

import { buildDbf } from "./buildDbf";
import { decodeCp850, encodeCp850 } from "./cp850";
import { parseDbf } from "./dbf";

test("decodes the bytes Ventas 32 writes for the Spanish characters", () => {
  const bytes = Uint8Array.from([
    0xa0, 0x82, 0xa1, 0xa2, 0xa3, 0x81, 0xa4, 0x90, 0xb5, 0xd6, 0xe0, 0xe9,
    0xa5, 0xa7, 0xf8,
  ]);

  expect(decodeCp850(bytes)).toBe("áéíóúüñÉÁÍÓÚÑº°");
});

test("keeps ASCII as it is", () => {
  expect(decodeCp850(new TextEncoder().encode("CUADERNO N 50"))).toBe(
    "CUADERNO N 50",
  );
});

test("every character above ASCII encodes back to its byte", () => {
  for (let byte = 0x80; byte <= 0xff; byte++) {
    const char = decodeCp850(Uint8Array.of(byte));
    expect(encodeCp850(char)).toBe(byte);
  }
});

test("a DBF text field is read as CP850", () => {
  const bytes = buildDbf(
    [{ name: "DESC", type: "C", length: 20 }],
    [{ DESC: "SEÑALADORES Nº50 90°" }],
  );

  expect(parseDbf(bytes, { DESC: { type: "C", length: 20 } })).toEqual([
    { DESC: "SEÑALADORES Nº50 90°" },
  ]);
  expect(bytes).toContain(0xa5);
  expect(bytes).toContain(0xa7);
  expect(bytes).toContain(0xf8);
});
