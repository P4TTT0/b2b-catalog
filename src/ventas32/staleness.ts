const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
// Argentina is UTC-3 all year (no DST).
const ARGENTINA_OFFSET_MS = -3 * HOUR_MS;

// The agent runs on the distributor's PC, which is off on weekends and holidays, so only Monday to Friday counts.
// There is no holiday calendar: a single holiday stays under the threshold, a long break may alert once.
const STALE_AFTER_WEEKDAY_MS = 48 * HOUR_MS;
const RESEND_AFTER_WEEKDAY_MS = 24 * HOUR_MS;

// Milliseconds between two instants that fall on Monday to Friday in Argentina time.
export function weekdayMsBetween(from: Date, to: Date) {
  if (to <= from) return 0;
  const start = from.getTime() + ARGENTINA_OFFSET_MS;
  const end = to.getTime() + ARGENTINA_OFFSET_MS;
  let total = 0;
  for (
    let day = Math.floor(start / DAY_MS) * DAY_MS;
    day < end;
    day += DAY_MS
  ) {
    const weekday = new Date(day).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    total += Math.min(end, day + DAY_MS) - Math.max(start, day);
  }
  return total;
}

// More than two business days since the last success means the agent stopped: the panel turns red and the alert starts.
export function isStale(lastSuccess: string, now: Date) {
  return weekdayMsBetween(new Date(lastSuccess), now) > STALE_AFTER_WEEKDAY_MS;
}

// Emails once stale, then every 24 weekday hours while it stays stale. lastAlert is when the previous email went out:
// one at or before lastSuccess belongs to an earlier outage. With no success ever there is nothing to alert about: the
// admin panel shows "never synced" in red.
export function shouldSendStaleAlert(
  lastSuccess: string | undefined,
  lastAlert: string | undefined,
  now: Date,
) {
  if (!lastSuccess || !isStale(lastSuccess, now)) return false;
  if (!lastAlert || Date.parse(lastAlert) <= Date.parse(lastSuccess)) {
    return true;
  }
  return weekdayMsBetween(new Date(lastAlert), now) >= RESEND_AFTER_WEEKDAY_MS;
}
