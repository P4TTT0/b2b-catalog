// The server runs in UTC, but dates set by the admin (such as new_until) are Argentine calendar days.
export function argentinaToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(now);
}

// The instant the Argentine today began (UTC-3, no daylight saving), for queries on what happened "today".
export function argentinaStartOfToday(now = new Date()) {
  return new Date(`${argentinaToday(now)}T00:00:00-03:00`);
}

// The Argentine calendar day `days` after today: the default end of a novelty.
export function argentinaDaysFromToday(days: number, now = new Date()) {
  const [year, month, day] = argentinaToday(now).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
}
