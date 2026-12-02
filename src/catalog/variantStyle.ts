// Shared by the read-only variant list and the variant picker.
export const variantsTitleClasses =
  "text-small font-bold tracking-widest text-muted uppercase";

// The colors a variant name can start with ("Azul", "Verde manzana"), so the page shows the color beside the name.
// A name that is not a color (a model, "A4") has no swatch.
const colors: Record<string, string> = {
  amarillo: "#f5c518",
  azul: "#1f4fbf",
  blanco: "#ffffff",
  bordo: "#7a1530",
  celeste: "#7cc4ef",
  dorado: "#c9a227",
  fucsia: "#d6247c",
  gris: "#8a8f99",
  lila: "#b9a2e0",
  marron: "#7a4a26",
  naranja: "#f07c1a",
  negro: "#1b1b1f",
  plateado: "#c0c4cc",
  rojo: "#d62828",
  rosa: "#f39bc0",
  turquesa: "#1fb5ad",
  verde: "#2e9e4f",
  violeta: "#7b3fbf",
};

export function variantColor(name: string) {
  const first = name
    .trim()
    .split(/\s+/)[0]
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  return colors[first];
}
