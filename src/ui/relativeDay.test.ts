import { expect, test } from "vitest";

import { relativeDay, timeAgo } from "./relativeDay";

// 2026-11-10T01:00Z is still 22:00 of November 9 in Argentina.
const now = new Date("2026-11-10T01:00:00Z");

test.each([
  ["2026-11-10T00:30:00Z", "Hoy"],
  ["2026-11-09T12:00:00Z", "Hoy"],
  ["2026-11-09T02:59:00Z", "Ayer"],
  ["2026-11-07T15:00:00Z", "Hace 2 días"],
  ["2026-11-02T15:00:00Z", "Hace 7 días"],
])("a client registered at %s is %s", (from, label) => {
  expect(relativeDay(from, now)).toBe(label);
});

test("the day changes at Argentine midnight, not UTC midnight", () => {
  const registered = "2026-11-09T22:00:00Z";
  expect(relativeDay(registered, new Date("2026-11-10T02:59:00Z"))).toBe("Hoy");
  expect(relativeDay(registered, new Date("2026-11-10T03:00:00Z"))).toBe(
    "Ayer",
  );
});

test.each([
  ["2026-11-10T00:01:00Z", "hace 59 min"],
  ["2026-11-10T00:00:00Z", "hace 1 h"],
  ["2026-11-09T01:01:00Z", "hace 23 h"],
  ["2026-11-09T01:00:00Z", "ayer"],
  // A clock a little ahead of the server's never reads as the future.
  ["2026-11-10T01:05:00Z", "hace 1 min"],
])("an event at %s happened %s", (from, label) => {
  expect(timeAgo(from, now)).toBe(label);
});
