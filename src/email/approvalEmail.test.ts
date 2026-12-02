import { expect, test } from "vitest";

import { approvalEmail } from "./approvalEmail";

test("links to the login page with the client's email in the fragment, in the button and the plain text", () => {
  const { html, text } = approvalEmail(
    "https://lionel.example/",
    "cliente+sol@example.com",
  );
  const url =
    "https://lionel.example/ingresar#email=cliente%2Bsol%40example.com";

  expect(html).toContain(`href="${url}"`);
  expect(html).toContain('src="https://lionel.example/email/logo.png"');
  expect(text).toContain(url);
});

test("escapes the site address so it cannot break out of the attributes", () => {
  const { html } = approvalEmail(
    'https://x.example/"><script>alert(1)</script>',
    "a@b.com",
  );

  expect(html).not.toContain("<script>");
  expect(html).toContain("&quot;&gt;&lt;script&gt;");
});
