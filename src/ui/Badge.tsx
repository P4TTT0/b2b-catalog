import type { CSSProperties } from "react";

const badges = {
  oferta: {
    label: "OFERTA",
    classes:
      "border-solid border-navy bg-celeste text-navy shadow-[2px_2px_0_var(--color-navy)]",
  },
  nuevo: {
    label: "NUEVO",
    classes:
      "border-solid border-navy bg-blush text-navy shadow-[2px_2px_0_var(--color-navy)]",
  },
  agotado: {
    label: "Agotado",
    classes: "border-dashed border-line bg-agotado-bg text-agotado",
  },
};

export type BadgeKind = keyof typeof badges;

export function Badge({ kind }: { kind: BadgeKind }) {
  const { label, classes } = badges[kind];
  return (
    <span
      className={`inline-block rounded-sm border-2 px-2 py-1 text-small font-bold ${classes}`}
    >
      {label}
    </span>
  );
}

// The discount by a product card's price, in place of "OFERTA" on its photo: the percentage says how much, not just
// that it is on sale. A step larger than the other badges, since it is the card's selling point. The percentage comes
// from the database, rounded down.
export function DiscountBadge({
  percent,
  style,
}: {
  percent: number;
  style?: CSSProperties;
}) {
  return (
    // The padding follows the font size, so a badge shrunk to fit keeps its proportions.
    <span
      style={style}
      className="inline-block rounded-sm border-2 border-solid border-navy bg-sale px-[0.625em] py-[0.25em] text-base leading-tight font-bold text-white shadow-[3px_3px_0_var(--color-navy)]"
    >
      <span aria-hidden="true">-{percent}%</span>
      <span className="sr-only">{percent}% de descuento</span>
    </span>
  );
}
