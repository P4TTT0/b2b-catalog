import { expect, test, vi } from "vitest";

test("session cookies are hidden from JavaScript and kept to this site", async () => {
  const { SESSION_COOKIE_OPTIONS } = await import("./cookieOptions");

  expect(SESSION_COOKIE_OPTIONS).toMatchObject({
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
});

test("session cookies are secure only in production", async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  expect((await import("./cookieOptions")).SESSION_COOKIE_OPTIONS.secure).toBe(
    true,
  );

  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  expect((await import("./cookieOptions")).SESSION_COOKIE_OPTIONS.secure).toBe(
    false,
  );
  vi.unstubAllEnvs();
});
