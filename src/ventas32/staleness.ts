const HOUR_MS = 60 * 60 * 1000;

// A sync older than this means the agent stopped: the panel turns red and the alert starts.
export const STALE_AFTER_MS = 24 * HOUR_MS;

// Emails once the last success is over 24 h old, then every 24 h while it stays stale. lastAlert is when the previous
// email went out: one at or before lastSuccess belongs to an earlier outage. With no success ever there is nothing to
// alert about: the admin panel shows "never synced" in red.
export function shouldSendStaleAlert(
  lastSuccess: string | undefined,
  lastAlert: string | undefined,
  now: Date,
) {
  if (!lastSuccess) return false;
  if (now.getTime() - Date.parse(lastSuccess) < STALE_AFTER_MS) return false;
  if (!lastAlert || Date.parse(lastAlert) <= Date.parse(lastSuccess)) {
    return true;
  }
  return now.getTime() - Date.parse(lastAlert) >= STALE_AFTER_MS;
}
