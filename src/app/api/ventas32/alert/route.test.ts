import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
  sendEmail: vi.fn(),
}));
vi.mock("@/auth/adminClient", () => {
  const syncs = {
    select: () => syncs,
    eq: () => syncs,
    order: () => syncs,
    limit: mocks.limit,
  };
  const alertState = {
    select: () => alertState,
    maybeSingle: mocks.maybeSingle,
    upsert: mocks.upsert,
  };
  return {
    createAdminClient: () => ({
      from: (table: string) =>
        table === "ventas32_alert_state" ? alertState : syncs,
    }),
  };
});
vi.mock("@/email/sendEmail", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/settings/siteSettings", () => ({
  getSiteSettings: async () => ({ email: "admin@example.com" }),
}));

const call = (token: string | null = "cron") =>
  GET(
    new Request("http://localhost/api/ventas32/alert", {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    }),
  );
const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 3_600_000).toISOString();

afterEach(() => vi.useRealTimers());

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", "cron");
  vi.useFakeTimers({ now: new Date("2026-11-26T15:00:00Z"), toFake: ["Date"] });
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.limit.mockResolvedValue({
    data: [{ received_at: hoursAgo(50) }],
    error: null,
  });
  mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
  mocks.upsert.mockResolvedValue({ error: null });
});

test("answers 503 without a configured secret and 401 with a wrong one", async () => {
  expect((await call("bad")).status).toBe(401);
  expect((await call(null)).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "");
  expect((await call()).status).toBe(503);
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

test("emails the distributor when the last success is over two business days old", async () => {
  const response = await call();

  expect(await response.json()).toEqual({ sent: true });
  expect(mocks.sendEmail).toHaveBeenCalledWith(
    expect.objectContaining({ to: "admin@example.com" }),
  );
});

test("records the send, so the next email waits 24 weekday hours", async () => {
  await call();

  expect(mocks.upsert).toHaveBeenCalledWith({
    id: true,
    sent_at: "2026-11-26T15:00:00.000Z",
  });
});

test("a failed send is not recorded and answers 502, so the next run retries", async () => {
  mocks.sendEmail.mockRejectedValueOnce(new Error("smtp down"));

  expect((await call()).status).toBe(502);
  expect(mocks.upsert).not.toHaveBeenCalled();
});

test("answers 500 when the send cannot be saved, so the cron log shows it", async () => {
  mocks.upsert.mockResolvedValueOnce({ error: { code: "XX000" } });

  const response = await call();

  expect(response.status).toBe(500);
  expect(await response.json()).not.toHaveProperty("sent");
  expect(mocks.sendEmail).toHaveBeenCalledTimes(1);
});

test("sends nothing when there has never been a sync", async () => {
  mocks.limit.mockResolvedValue({ data: [], error: null });

  expect(await (await call()).json()).toEqual({ sent: false });
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

test("stays quiet when the sync is recent", async () => {
  mocks.limit.mockResolvedValue({
    data: [{ received_at: hoursAgo(2) }],
    error: null,
  });

  expect(await (await call()).json()).toEqual({ sent: false });
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

test("does not email again within 24 hours of the last email", async () => {
  mocks.maybeSingle.mockResolvedValue({
    data: { sent_at: hoursAgo(3) },
    error: null,
  });

  expect(await (await call()).json()).toEqual({ sent: false });
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

test("emails again 24 hours after the last email while still stale", async () => {
  mocks.maybeSingle.mockResolvedValue({
    data: { sent_at: hoursAgo(24.2) },
    error: null,
  });

  expect(await (await call()).json()).toEqual({ sent: true });
});
