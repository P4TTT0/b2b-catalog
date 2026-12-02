import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { Ventas32StatusLine } from "./Ventas32Status";
import type { SyncRow } from "./ventas32Sync";

const now = new Date("2026-11-28T15:00:00Z");
const minutesAgo = (minutes: number) =>
  new Date(now.getTime() - minutes * 60_000).toISOString();
const ok = (minutes: number, unknown_codes: string[] = []): SyncRow => ({
  received_at: minutesAgo(minutes),
  ok: true,
  error: null,
  unknown_codes,
});
const failed = (minutes: number, error: string): SyncRow => ({
  received_at: minutesAgo(minutes),
  ok: false,
  error,
  unknown_codes: [],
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

test("a success older than a day is flagged", () => {
  const last = ok(30 * 60);
  render(
    <Ventas32StatusLine status={{ lastAttempt: last, lastOk: last, now }} />,
  );

  expect(chip().textContent).toBe("Ventas 32: última sincronización ayer");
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

test("the codes without a product can be listed", () => {
  const last = ok(1, ["0123", "CU-1"]);
  render(
    <Ventas32StatusLine status={{ lastAttempt: last, lastOk: last, now }} />,
  );

  screen.getByText("2 códigos de Ventas 32 sin producto");
  screen.getByText("0123, CU-1");
});
