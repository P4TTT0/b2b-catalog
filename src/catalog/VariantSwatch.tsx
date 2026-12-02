import { variantColor } from "./variantStyle";

// A dot with the variant's color, or nothing for a variant that is not a color. Decorative: the name says it.
export function VariantSwatch({
  name,
  soldOut = false,
}: {
  name: string;
  soldOut?: boolean;
}) {
  const color = variantColor(name);
  if (!color) return null;
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: color }}
      className={`size-5 flex-none rounded-full border-2 border-navy ${soldOut ? "opacity-35" : ""}`}
    />
  );
}
