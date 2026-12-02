import { expect, test } from "vitest";

import { shouldSendStaleAlert } from "./staleness";

const last = "2026-11-01T00:00:00Z";
const hoursAfter = (hours: number) =>
  new Date(Date.parse(last) + hours * 3_600_000);

test("a recent sync sends nothing", () => {
  expect(shouldSendStaleAlert(last, undefined, hoursAfter(23.9))).toBe(false);
});

test("without any sync it sends nothing: the panel already shows it", () => {
  expect(
    shouldSendStaleAlert(
      undefined,
      undefined,
      new Date("2026-11-28T12:00:00Z"),
    ),
  ).toBe(false);
});

test("it sends at any hour once stale and no email went out since the last sync", () => {
  expect(shouldSendStaleAlert(last, undefined, hoursAfter(24))).toBe(true);
  expect(shouldSendStaleAlert(last, undefined, hoursAfter(31.5))).toBe(true);
});

test("an email from before the last sync belongs to an earlier outage", () => {
  expect(
    shouldSendStaleAlert(last, "2026-10-20T00:00:00Z", hoursAfter(24)),
  ).toBe(true);
});

test("after an email it waits 24 hours, then sends again", () => {
  const sent = hoursAfter(24.5).toISOString();
  expect(shouldSendStaleAlert(last, sent, hoursAfter(30))).toBe(false);
  expect(shouldSendStaleAlert(last, sent, hoursAfter(48.4))).toBe(false);
  expect(shouldSendStaleAlert(last, sent, hoursAfter(48.5))).toBe(true);
});
