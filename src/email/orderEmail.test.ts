import { expect, test } from "vitest";

import type { Order } from "@/orders/order";

import { orderCopyEmail, orderEmail } from "./orderEmail";

const order: Order = {
  id: "8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f",
  sentAt: "2026-11-14T18:30:00Z",
  client: {
    businessName: "Sol S.R.L.",
    storeName: "Librería Sol",
    contactName: "Ana Pérez",
    phone: "11 5555 0000",
    taxId: "30712345671",
    address: "Calle 1",
    city: "CABA",
    postalCode: "1425",
  },
  lines: [
    { code: "00850", name: "Lápiz negro", quantity: 24, unitPrice: 150.5 },
    {
      code: "01200",
      name: "Témpera 250 ml",
      variant: "Rojo",
      quantity: 12,
      unitPrice: 1000,
    },
  ],
};

test("lists every line with its code, variant, quantity and price, and the totals with IVA, without a link", () => {
  const { subject, html, text } = orderEmail(
    "https://lionel.example/",
    order,
    "ana@sol.example",
    false,
  );

  expect(subject).toBe("Nuevo pedido de Librería Sol");
  for (const body of [html, text]) {
    expect(body).toContain("00850");
    expect(body).toContain("Témpera 250 ml");
    expect(body).toContain("Rojo");
    expect(body).toContain("30-71234567-1");
    expect(body).toContain("ana@sol.example");
    // 24 × 150,50 = 3.612 and 12 × 1.000 = 12.000; net 15.612, IVA 3.278,52, total 18.890,52.
    expect(body).toContain("3.612,00");
    expect(body).toContain("15.612,00");
    expect(body).toContain("3.278,52");
    expect(body).toContain("18.890,52");
    expect(body).not.toContain("/pedidos/");
  }
});

test("mentions the attached note only when it is attached", () => {
  const args = ["https://lionel.example", order, "ana@sol.example"] as const;

  expect(orderEmail(...args, true).text).toContain("nota de pedido en PDF");
  expect(orderEmail(...args, false).text).not.toContain("PDF");
});

test("shows the client's note in the distributor's email and the client's copy, escaped, and nothing without one", () => {
  const withNote = { ...order, note: "Si no hay azul,\nmandar <b>rojo</b>" };
  const args = ["https://lionel.example", withNote, "ana@sol.example"] as const;

  const distributor = orderEmail(...args, false);
  const copy = orderCopyEmail(...args);
  for (const body of [
    distributor.html,
    distributor.text,
    copy.html,
    copy.text,
  ]) {
    expect(body).toContain("Aclaraciones");
    expect(body).toContain("Si no hay azul,");
  }
  expect(distributor.html).toContain(
    "Si no hay azul,<br />mandar &lt;b&gt;rojo&lt;/b&gt;",
  );
  expect(distributor.html).not.toContain("<b>rojo");
  expect(distributor.text).toContain("Si no hay azul,\nmandar <b>rojo</b>");

  const plain = orderEmail(
    "https://lionel.example",
    order,
    "ana@sol.example",
    false,
  );
  expect(plain.html).not.toContain("Aclaraciones");
  expect(plain.text).not.toContain("Aclaraciones");
});

test("escapes what the client typed", () => {
  const { html } = orderEmail(
    "https://lionel.example",
    {
      ...order,
      client: { ...order.client, storeName: "<script>alert(1)</script>" },
    },
    "ana@sol.example",
    false,
  );

  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;script&gt;");
});

test("the client's copy shows the same order, links to it and tells them replying reaches the distributor", () => {
  const { subject, html, text } = orderCopyEmail(
    "https://lionel.example",
    order,
    "ana@sol.example",
  );

  expect(subject).toBe("Recibimos tu pedido");
  for (const body of [html, text]) {
    expect(body).toContain("01200");
    expect(body).toContain("18.890,52");
    expect(body).toContain(`https://lionel.example/pedidos/${order.id}`);
    expect(body).toContain("le escribís a la distribuidora");
  }
});
