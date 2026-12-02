// A cart line's key in the snapshot: the product code, plus the variant for a variant line. Plain module, so both the
// server snapshot and the client components can import it.
export function cartLineKey(code: string, variant: string | null = null) {
  return variant === null ? code : `${code}\u0000${variant}`;
}
