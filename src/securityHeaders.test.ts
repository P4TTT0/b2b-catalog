import { expect, test } from "vitest";

import nextConfig from "../next.config";

async function headers() {
  const rules = await nextConfig.headers!();
  const all = rules.find((rule) => rule.source === "/:path*");
  return Object.fromEntries(all!.headers.map(({ key, value }) => [key, value]));
}

function directives(policy: string) {
  return Object.fromEntries(
    policy.split("; ").map((directive) => {
      const [name, ...sources] = directive.split(" ");
      return [name, sources];
    }),
  );
}

test("every response forbids framing the site and sniffing content types", async () => {
  const all = await headers();

  expect(directives(all["Content-Security-Policy"])["frame-ancestors"]).toEqual(
    ["'none'"],
  );
  expect(all["X-Frame-Options"]).toBe("DENY");
  expect(all["X-Content-Type-Options"]).toBe("nosniff");
});

test("the content security policy allows only the site itself and Turnstile", async () => {
  const policy = directives((await headers())["Content-Security-Policy"]);

  expect(policy["default-src"]).toEqual(["'self'"]);
  expect(policy["script-src"]).toEqual([
    "'self'",
    "'unsafe-inline'",
    "https://challenges.cloudflare.com",
  ]);
  expect(policy["frame-src"]).toEqual(["https://challenges.cloudflare.com"]);
  expect(policy["connect-src"]).toEqual(["'self'"]);
  expect(policy["object-src"]).toEqual(["'none'"]);
  expect(policy["base-uri"]).toEqual(["'self'"]);
  expect(policy["form-action"]).toEqual(["'self'"]);
});
