import { argentinaToday } from "@/catalog/argentinaToday";

const DAY_MS = 24 * 60 * 60 * 1000;

// Counts Argentine calendar days, not 24-hour spans: a client who registered at 23:00 is "Ayer" an hour later.
export function relativeDay(from: string | Date, now = new Date()) {
  const days = Math.round(
    (Date.parse(argentinaToday(now)) -
      Date.parse(argentinaToday(new Date(from)))) /
      DAY_MS,
  );
  if (days <= 0) return "Hoy";
  if (days === 1) return "Ayer";
  return `Hace ${days} días`;
}
