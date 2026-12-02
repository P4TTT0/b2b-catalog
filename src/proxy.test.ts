import { NextRequest } from "next/server";
import { expect, test, vi } from "vitest";

import { config, proxy } from "./proxy";

const supabase = vi.hoisted(() => ({ getClaims: vi.fn() }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: supabase.getClaims } }),
}));

test("the page is served when the session cannot be refreshed", async () => {
  supabase.getClaims.mockRejectedValue(new Error("network down"));
  vi.spyOn(console, "error").mockImplementation(() => {});

  const response = await proxy(new NextRequest("http://localhost/"));

  expect(response.status).toBe(200);
  expect(response.headers.get("x-middleware-next")).toBe("1");
});

test("the proxy runs on pages but not on static assets", () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`);

  for (const path of ["/", "/ingresar", "/auth/confirm", "/productos/x"]) {
    expect(matcher.test(path), path).toBe(true);
  }
  for (const path of [
    "/_next/static/chunk.js",
    "/_next/image",
    "/favicon.ico",
    "/logo.svg",
    "/hero.webp",
  ]) {
    expect(matcher.test(path), path).toBe(false);
  }
});
