import { expect, test } from "vitest";

import { newClientEmail, type NewClient } from "./newClientEmail";

const client: NewClient = {
  id: "11111111-2222-3333-4444-555555555555",
  email: "shop@example.com",
  business_name: "Business SA",
  store_name: "Store",
  contact_name: "Contact",
  phone: "11 5555 0000",
  tax_id: "20123456786",
  address: "Calle 1",
  city: "CABA",
  postal_code: "C1425ABC",
};

test("lists the store details and links to the client in the admin panel", () => {
  const { subject, html, text } = newClientEmail(
    "https://shop.example/",
    client,
  );
  const url =
    "https://shop.example/admin/clientes/11111111-2222-3333-4444-555555555555";

  expect(subject).toContain("Store");
  expect(html).toContain(`href="${url}"`);
  expect(text).toContain(url);
  for (const value of ["Business SA", "20-12345678-6", "shop@example.com"]) {
    expect(html).toContain(value);
    expect(text).toContain(value);
  }
  expect(text).toContain("Calle 1, CABA (C1425ABC)");
});

test("escapes the values the client typed", () => {
  const { html } = newClientEmail("https://shop.example", {
    ...client,
    store_name: '<script>alert("x")</script>',
    business_name: "<b>Biz</b>",
    address: "<i>Calle</i>",
  });

  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("<b>Biz");
  expect(html).toContain("&lt;b&gt;Biz");
  expect(html).not.toContain("<i>Calle");
  expect(html).toContain("&lt;i&gt;Calle");
});

test("keeps line breaks out of the subject", () => {
  const { subject } = newClientEmail("https://shop.example", {
    ...client,
    store_name: "A\r\nBcc: x@example.com",
  });

  expect(subject).not.toMatch(/[\r\n]/);
});
