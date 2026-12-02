import {
  Archive,
  Baby,
  Backpack,
  BookOpen,
  BookText,
  Bookmark,
  BriefcaseBusiness,
  Brush,
  Calculator,
  CalendarDays,
  Clipboard,
  Eraser,
  Feather,
  Files,
  FolderOpen,
  Gamepad2,
  Gift,
  GraduationCap,
  Highlighter,
  Library,
  Mail,
  Notebook,
  Package,
  Palette,
  Paperclip,
  PartyPopper,
  Pen,
  Pencil,
  Pin,
  Printer,
  Puzzle,
  Ruler,
  Scissors,
  Shapes,
  Sparkles,
  Stamp,
  Star,
  Sticker,
  Tag,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

// The closed lists the admin picks from, icons ordered by label. The database stores only the keys and its check constraints repeat them
// (supabase/migrations/20261130012547_add_category_icon_and_accent.sql): change both together.
export const CATEGORY_ICONS = {
  archive: { icon: Archive, label: "Archivo" },
  baby: { icon: Baby, label: "Bebé" },
  library: { icon: Library, label: "Biblioteca" },
  "graduation-cap": { icon: GraduationCap, label: "Birrete" },
  sparkles: { icon: Sparkles, label: "Brillos" },
  package: { icon: Package, label: "Caja" },
  calculator: { icon: Calculator, label: "Calculadora" },
  calendar: { icon: CalendarDays, label: "Calendario" },
  folder: { icon: FolderOpen, label: "Carpeta" },
  pin: { icon: Pin, label: "Chinche" },
  paperclip: { icon: Paperclip, label: "Clip" },
  party: { icon: PartyPopper, label: "Cotillón" },
  notebook: { icon: Notebook, label: "Cuaderno" },
  star: { icon: Star, label: "Estrella" },
  tag: { icon: Tag, label: "Etiqueta" },
  shapes: { icon: Shapes, label: "Formas" },
  eraser: { icon: Eraser, label: "Goma" },
  printer: { icon: Printer, label: "Impresora" },
  gamepad: { icon: Gamepad2, label: "Juegos" },
  pen: { icon: Pen, label: "Lapicera" },
  pencil: { icon: Pencil, label: "Lápiz" },
  "book-text": { icon: BookText, label: "Libro" },
  "book-open": { icon: BookOpen, label: "Libro abierto" },
  backpack: { icon: Backpack, label: "Mochila" },
  palette: { icon: Palette, label: "Paleta" },
  files: { icon: Files, label: "Papeles" },
  brush: { icon: Brush, label: "Pincel" },
  feather: { icon: Feather, label: "Pluma" },
  briefcase: { icon: BriefcaseBusiness, label: "Portafolio" },
  clipboard: { icon: Clipboard, label: "Portapapeles" },
  gift: { icon: Gift, label: "Regalo" },
  ruler: { icon: Ruler, label: "Regla" },
  highlighter: { icon: Highlighter, label: "Resaltador" },
  puzzle: { icon: Puzzle, label: "Rompecabezas" },
  stamp: { icon: Stamp, label: "Sello" },
  bookmark: { icon: Bookmark, label: "Señalador" },
  mail: { icon: Mail, label: "Sobre" },
  sticker: { icon: Sticker, label: "Sticker" },
  scissors: { icon: Scissors, label: "Tijera" },
} satisfies Record<string, { icon: LucideIcon; label: string }>;

export const CATEGORY_ACCENTS = {
  pink: { color: "var(--color-accent-pink)", label: "Rosa" },
  indigo: { color: "var(--color-accent-indigo)", label: "Índigo" },
  aqua: { color: "var(--color-accent-aqua)", label: "Aqua" },
  purple: { color: "var(--color-accent-purple)", label: "Violeta" },
  yellow: { color: "var(--color-accent-yellow)", label: "Amarillo" },
  sky: { color: "var(--color-accent-sky)", label: "Celeste" },
  orange: { color: "var(--color-accent-orange)", label: "Naranja" },
  fuchsia: { color: "var(--color-accent-fuchsia)", label: "Fucsia" },
  terracotta: { color: "var(--color-accent-terracotta)", label: "Terracota" },
} satisfies Record<string, { color: string; label: string }>;

export type CategoryIconKey = keyof typeof CATEGORY_ICONS;
export type CategoryAccentKey = keyof typeof CATEGORY_ACCENTS;

export function isCategoryIcon(key: unknown): key is CategoryIconKey {
  return typeof key === "string" && Object.hasOwn(CATEGORY_ICONS, key);
}

export function isCategoryAccent(key: unknown): key is CategoryAccentKey {
  return typeof key === "string" && Object.hasOwn(CATEGORY_ACCENTS, key);
}

export function categoryIcon(key: CategoryIconKey): LucideIcon {
  return CATEGORY_ICONS[key].icon;
}

// Sets --accent to the category's color; elements inside use it as var(--accent).
export function accentStyle(key: CategoryAccentKey) {
  return { "--accent": CATEGORY_ACCENTS[key].color } as CSSProperties;
}
