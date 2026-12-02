// Ventas 32 is a DOS Clipper program: its text is code page 850, which TextDecoder does not know. Bytes below 0x80 are
// ASCII; this is the rest, 0x80 to 0xFF in order.
const HIGH =
  "ÇüéâäàåçêëèïîìÄÅ" +
  "ÉæÆôöòûùÿÖÜø£Ø×ƒ" +
  "áíóúñÑªº¿®¬½¼¡«»" +
  "░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐" +
  "└┴┬├─┼ãÃ╚╔╩╦╠═╬¤" +
  "ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀" +
  "ÓßÔÒõÕµþÞÚÛÙýÝ¯´" +
  "­±‗¾¶§÷¸°¨·¹³²■ ";

export function decodeCp850(bytes: Uint8Array) {
  let text = "";
  for (const byte of bytes) {
    text += byte < 0x80 ? String.fromCharCode(byte) : HIGH[byte - 0x80];
  }
  return text;
}

// The byte of a character, for the test files. Characters outside the page are a mistake in the test.
export function encodeCp850(char: string) {
  const code = char.charCodeAt(0);
  if (code < 0x80) return code;
  const index = HIGH.indexOf(char);
  if (index < 0) throw new Error(`Not in CP850: ${char}`);
  return 0x80 + index;
}
