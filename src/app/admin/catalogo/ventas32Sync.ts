import { io } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";

import { STALE_AFTER_MS } from "@/ventas32/staleness";

import { relativeDay } from "../relativeDay";

export type SyncRow = {
  received_at: string;
  ok: boolean;
  error: string | null;
  unknown_codes: string[];
};

export type Ventas32Status = {
  lastAttempt: SyncRow | null;
  lastOk: SyncRow | null;
  now: Date;
};

// Server only. The latest attempt and the latest successful one, read with the admin's session.
export async function getVentas32Status(): Promise<Ventas32Status> {
  await io();
  const client = await createSessionClient();
  const latest = () =>
    client
      .from("ventas32_syncs")
      .select("received_at, ok, error, unknown_codes")
      .order("received_at", { ascending: false })
      .limit(1);
  const [lastAttempt, lastOk] = await Promise.all([
    latest(),
    latest().eq("ok", true),
  ]);
  for (const result of [lastAttempt, lastOk]) {
    if (result.error) throw result.error;
  }
  return {
    lastAttempt: lastAttempt.data?.[0] ?? null,
    lastOk: lastOk.data?.[0] ?? null,
    now: new Date(),
  };
}

// "hace 12 min", "hace 3 h", "ayer", "hace 3 días".
function ago(from: string, now: Date) {
  const minutes = Math.max(
    1,
    Math.floor((now.getTime() - Date.parse(from)) / 60_000),
  );
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 24 * 60) return `hace ${Math.floor(minutes / 60)} h`;
  return relativeDay(from, now).toLowerCase();
}

// What the panel says about the sync, and whether the distributor should look at it: it never ran, the last attempt
// failed, or the last success is over a day old (the agent probably stopped).
export function describeVentas32Status({
  lastAttempt,
  lastOk,
  now,
}: Ventas32Status) {
  if (!lastAttempt) {
    return {
      problem: true,
      text: "Ventas 32: todavía no sincronizó",
      detail: null,
    };
  }
  if (!lastAttempt.ok) {
    const since = lastOk
      ? ` Última correcta: ${ago(lastOk.received_at, now)}.`
      : "";
    return {
      problem: true,
      text: `Ventas 32: falló la última sincronización.${since}`,
      // What the server stored, in English: for whoever has to fix it, in the tooltip.
      detail: lastAttempt.error,
    };
  }
  const stale =
    now.getTime() - Date.parse(lastAttempt.received_at) > STALE_AFTER_MS;
  return {
    problem: stale,
    detail: null,
    text: `Ventas 32: ${stale ? "última sincronización" : "sincronizado"} ${ago(lastAttempt.received_at, now)}`,
  };
}
