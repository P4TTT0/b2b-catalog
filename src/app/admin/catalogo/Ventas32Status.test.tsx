import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { Ventas32StatusLine } from "./Ventas32Status";
import type { SyncRow } from "./ventas32Sync";

const now = new Date("2026-11-28T15:00:00Z");
const minutesAgo = (minutes: number) =>
  new Date(now.getTime() - minutes * 60_000).toISOString();
const ok = (minutes: number): SyncRow => ({
  received_at: minutesAgo(minutes),
  ok: true,
  error: null,
});
const failed = (minutes: number, error: string): SyncRow => ({
  received_at: minutesAgo(minutes),
  ok: false,
  error,
});

function chip() {
  return screen.getByText(/^Ventas 32/);
}

test("a recent sync reads as fine", () => {
  const last = ok(12);
  render(
    <Ventas32StatusLine status={{ lastAttempt: last, lastOk: last, now }} />,
  );

  expect(chip().textContent).toBe("Ventas 32: sincronizado hace 12 min");
  expect(chip().className).not.toContain("text-error");
});

test("a sync from the day before the weekend is not flagged on the weekend", () => {
  // now is a Saturday: 30 hours ago is Friday morning.
  const last = ok(30 * 60);
  render(
    <Ventas32StatusLine status={{ lastAttempt: last, lastOk: last, now }} />,
  );

  expect(chip().textContent).toBe("Ventas 32: sincronizado ayer");
  expect(chip().className).not.toContain("text-error");
});

test("a success more than two business days old is flagged", () => {
  // Three days before Saturday 2026-11-28 is Wednesday: 60 weekday hours since.
  const last = ok(72 * 60);
  render(
    <Ventas32StatusLine status={{ lastAttempt: last, lastOk: last, now }} />,
  );

  expect(chip().textContent).toContain("última sincronización");
  expect(chip().className).toContain("text-error");
});

test("a failed attempt shows its reason and the last good one", () => {
  render(
    <Ventas32StatusLine
      status={{
        lastAttempt: failed(5, "Missing field VENTAU"),
        lastOk: ok(180),
        now,
      }}
    />,
  );

  expect(chip().textContent).toContain("falló la última sincronización");
  // The server's English reason is only in the tooltip, never on the line.
  expect(chip().textContent).not.toContain("Missing field VENTAU");
  screen.getByRole("button", { name: "Detalle del error" });
  expect(chip().textContent).toContain("Última correcta: hace 3 h");
  expect(chip().className).toContain("text-error");
});

test("no sync yet is flagged", () => {
  render(
    <Ventas32StatusLine status={{ lastAttempt: null, lastOk: null, now }} />,
  );

  expect(chip().textContent).toBe("Ventas 32: todavía no sincronizó");
  expect(chip().className).toContain("text-error");
});
