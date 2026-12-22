import { describe, expect, it } from "vitest";
import {
  addDays,
  argentinaStartOfToday,
  argentinaToday,
} from "./argentinaToday";

describe("argentinaToday", () => {
  it("keeps the Argentine day after 21:00, when UTC is already on the next day", () => {
    expect(argentinaToday(new Date("2026-11-10T01:00:00Z"))).toBe("2026-11-09");
  });

  it("moves to the next day at Argentine midnight", () => {
    expect(argentinaToday(new Date("2026-11-10T03:00:00Z"))).toBe("2026-11-10");
  });
});

describe("argentinaStartOfToday", () => {
  it("is 03:00 UTC of the Argentine day, also after 21:00 when UTC is already on the next day", () => {
    expect(
      argentinaStartOfToday(new Date("2026-12-04T01:30:00Z")).toISOString(),
    ).toBe("2026-12-03T03:00:00.000Z");
  });

  it("starts the new day at Argentine midnight", () => {
    expect(
      argentinaStartOfToday(new Date("2026-12-04T03:00:00Z")).toISOString(),
    ).toBe("2026-12-04T03:00:00.000Z");
  });
});

describe("addDays", () => {
  it("adds days to a calendar day", () => {
    expect(addDays("2026-11-09", 30)).toBe("2026-12-09");
  });

  it("crosses the end of the year", () => {
    expect(addDays("2026-12-15", 30)).toBe("2027-01-14");
  });
});
