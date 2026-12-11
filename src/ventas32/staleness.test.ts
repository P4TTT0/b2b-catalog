import { describe, expect, test } from "vitest";

import { isStale, shouldSendStaleAlert, weekdayMsBetween } from "./staleness";

// Argentina is UTC-3, so 09:00 there is 12:00Z. 2026-11-06 is a Friday.
const at = (iso: string) => new Date(iso);
const hours = (ms: number) => ms / 3_600_000;

describe("weekdayMsBetween", () => {
  test("counts every hour inside a weekday", () => {
    expect(
      hours(
        weekdayMsBetween(
          at("2026-11-10T12:00:00Z"),
          at("2026-11-10T15:00:00Z"),
        ),
      ),
    ).toBe(3);
  });

  test("skips Saturday and Sunday", () => {
    // Friday 09:00 to Monday 09:00 in Argentina: 15 hours of Friday, 9 of Monday.
    expect(
      hours(
        weekdayMsBetween(
          at("2026-11-06T12:00:00Z"),
          at("2026-11-09T12:00:00Z"),
        ),
      ),
    ).toBe(24);
  });

  test("follows Argentina midnight, not UTC", () => {
    const fridayMorning = at("2026-11-06T12:00:00Z");
    // Saturday 01:00Z is still Friday 22:00 in Argentina.
    expect(
      hours(weekdayMsBetween(fridayMorning, at("2026-11-07T01:00:00Z"))),
    ).toBe(13);
    // Saturday 03:00Z is Argentina midnight: the weekend has started.
    expect(
      hours(weekdayMsBetween(fridayMorning, at("2026-11-07T03:00:00Z"))),
    ).toBe(15);
    // Monday 02:59Z is still Sunday in Argentina.
    expect(
      hours(weekdayMsBetween(fridayMorning, at("2026-11-09T02:59:00Z"))),
    ).toBeCloseTo(15);
  });

  test("is zero when the end is not after the start", () => {
    expect(
      weekdayMsBetween(at("2026-11-10T12:00:00Z"), at("2026-11-09T12:00:00Z")),
    ).toBe(0);
    expect(
      weekdayMsBetween(at("2026-11-10T15:00:00Z"), at("2026-11-10T12:00:00Z")),
    ).toBe(0);
  });
});

describe("isStale", () => {
  test("a Friday evening sync is fine all weekend and on Monday", () => {
    const friday = "2026-11-06T21:00:00Z"; // Friday 18:00
    expect(isStale(friday, at("2026-11-08T15:00:00Z"))).toBe(false); // Sunday
    expect(isStale(friday, at("2026-11-09T21:00:00Z"))).toBe(false); // Monday 18:00
  });

  test("a Friday sync with a Monday holiday is fine when the PC is back on Tuesday morning", () => {
    expect(isStale("2026-11-06T21:00:00Z", at("2026-11-10T12:00:00Z"))).toBe(
      false,
    );
  });

  test("a Tuesday morning outage is stale on Thursday morning, not before", () => {
    const tuesday = "2026-11-10T12:00:00Z"; // Tuesday 09:00
    expect(isStale(tuesday, at("2026-11-12T11:59:00Z"))).toBe(false);
    expect(isStale(tuesday, at("2026-11-12T12:01:00Z"))).toBe(true);
  });
});

describe("shouldSendStaleAlert", () => {
  const tuesday = "2026-11-10T12:00:00Z"; // Tuesday 09:00
  const thursday = at("2026-11-12T13:00:00Z");

  test("without any sync it sends nothing: the panel already shows it", () => {
    expect(shouldSendStaleAlert(undefined, undefined, thursday)).toBe(false);
  });

  test("it sends nothing while the sync is not stale", () => {
    expect(
      shouldSendStaleAlert(tuesday, undefined, at("2026-11-12T11:00:00Z")),
    ).toBe(false);
  });

  test("it sends once stale and no email went out since the last sync", () => {
    expect(shouldSendStaleAlert(tuesday, undefined, thursday)).toBe(true);
  });

  test("an email from before the last sync belongs to an earlier outage", () => {
    expect(
      shouldSendStaleAlert(tuesday, "2026-10-20T12:00:00Z", thursday),
    ).toBe(true);
  });

  test("after an email it waits 24 weekday hours, then sends again", () => {
    const sent = "2026-11-12T12:30:00Z"; // Thursday 09:30
    expect(
      shouldSendStaleAlert(tuesday, sent, at("2026-11-13T12:29:00Z")),
    ).toBe(false);
    expect(
      shouldSendStaleAlert(tuesday, sent, at("2026-11-13T12:30:00Z")),
    ).toBe(true);
  });

  test("re-sends do not land on the weekend", () => {
    const sent = "2026-11-13T12:30:00Z"; // Friday 09:30
    expect(
      shouldSendStaleAlert(tuesday, sent, at("2026-11-14T15:00:00Z")),
    ).toBe(false); // Saturday
    expect(
      shouldSendStaleAlert(tuesday, sent, at("2026-11-15T15:00:00Z")),
    ).toBe(false); // Sunday
    expect(
      shouldSendStaleAlert(tuesday, sent, at("2026-11-16T12:29:00Z")),
    ).toBe(false);
    expect(
      shouldSendStaleAlert(tuesday, sent, at("2026-11-16T12:30:00Z")),
    ).toBe(true); // Monday 09:30
  });
});
