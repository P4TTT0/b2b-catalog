import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { sendOrder } from "./actions";
import type { CartLine } from "./cart";

const ORDER_ID = "8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f";
// Not the $130.000 of the first release: the minimum comes from the site settings.
const MIN_ORDER_NET = 50_000;
const CONTACT_EMAIL = "contacto@lionel.example";
const CONTACT_PHONE = "11 5555 0000";

const line = (overrides: Partial<CartLine> = {}): CartLine => ({
  id: "line-1",
  code: "00850",
  name: "Lápiz",
  href: "/productos/00850",
  categoryIcon: "pencil",
  quantity: 1,
  minQuantity: 1,
  step: 1,
  unitPrice: MIN_ORDER_NET,
  soldOut: false,
  ...overrides,
});

const mocks = vi.hoisted(() => ({
  viewer: null as unknown as Viewer,
  lines: [] as CartLine[],
  rpc: vi.fn(),
  sendEmail: vi.fn(),
  renderOrderNote: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/email/sendEmail", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("./OrderNote", () => ({ renderOrderNote: mocks.renderOrderNote }));
vi.mock("./cart", () => ({ getCart: async () => mocks.lines }));
vi.mock("@/settings/siteSettings", () => ({
  getSiteSettings: async () => ({
    email: CONTACT_EMAIL,
    phone: CONTACT_PHONE,
    minOrderNet: MIN_ORDER_NET,
    instagram: null,
  }),
}));
vi.mock("./order", () => ({
  getOrder: async () => ({
    id: ORDER_ID,
    sentAt: "2026-11-14T18:30:00Z",
    client: {
      businessName: "Sol S.R.L.",
      storeName: "Librería Sol",
      contactName: "Ana",
      phone: "11 5555 0000",
      taxId: "30712345671",
      address: "Calle 1",
      city: "CABA",
      postalCode: "1425",
    },
    lines: [{ code: "00850", name: "Lápiz", quantity: 1, unitPrice: 1 }],
  }),
  noteFileName: () => "pedido-14-11-2026.pdf",
}));
vi.mock("@/orders/sentAt", () => ({
  formatSentAt: () => "14/11/26, 15:30",
}));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    rpc: mocks.rpc,
    auth: {
      getUser: async () => ({ data: { user: { email: "ana@sol.example" } } }),
    },
  }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("ORDER_EMAIL_TO", "pedidos@lionel.example");
  vi.stubEnv("SITE_URL", "https://lionel.example");
  mocks.viewer = {
    kind: "user",
    client: {
      status: "approved",
      businessName: "Sol S.R.L.",
      minimumRequired: false,
    },
  };
  mocks.lines = [line()];
  mocks.rpc.mockResolvedValue({ data: ORDER_ID, error: null });
  mocks.sendEmail.mockResolvedValue(undefined);
  mocks.renderOrderNote.mockResolvedValue(Buffer.from("%PDF-note"));
});

test("sends the order, emails it to the distributor and a copy to the client, and shows the sent order", async () => {
  expect(await sendOrder()).toEqual({
    ok: true,
    href: `/pedidos/${ORDER_ID}?envio=ok`,
  });
  expect(mocks.rpc).toHaveBeenCalledWith("send_order");
  expect(mocks.sendEmail.mock.calls.map(([email]) => email)).toEqual([
    expect.objectContaining({
      to: "pedidos@lionel.example",
      replyTo: "ana@sol.example",
      subject: "Nuevo pedido de Librería Sol",
    }),
    expect.objectContaining({
      to: "ana@sol.example",
      replyTo: "pedidos@lionel.example",
      subject: "Recibimos tu pedido",
    }),
  ]);
  expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
});

test("the distributor's email carries the order note as a PDF; the client's copy does not", async () => {
  await sendOrder();

  const [distributor, client] = mocks.sendEmail.mock.calls.map(
    ([email]) => email,
  );
  expect(distributor.attachments).toEqual([
    { filename: "pedido-14-11-2026.pdf", content: Buffer.from("%PDF-note") },
  ]);
  expect(distributor.text).toContain("Adjuntamos la nota de pedido");
  expect(client.attachments).toBeUndefined();
});

test("an order send_order refuses for being below the minimum is not emailed", async () => {
  mocks.rpc.mockResolvedValue({
    data: null,
    error: { code: "V3202", message: "Below the minimum order" },
  });

  expect(await sendOrder()).toEqual({
    ok: false,
    message: "Tu pedido todavía no llega al mínimo.",
  });
  expect(mocks.sendEmail).not.toHaveBeenCalled();
  expect(console.error).not.toHaveBeenCalled();
});

test("sends the client's note with the order", async () => {
  await sendOrder("Si no hay azul, mandar rojo");

  expect(mocks.rpc).toHaveBeenCalledWith("send_order", {
    p_note: "Si no hay azul, mandar rojo",
  });
});

test("a note send_order refuses for being too long is not emailed, and says so", async () => {
  mocks.rpc.mockResolvedValue({
    data: null,
    error: { code: "V3203", message: "The note is too long" },
  });

  const result = await sendOrder("x".repeat(501));

  expect(result.ok).toBe(false);
  expect(result.message).toContain("aclaraciones");
  expect(mocks.sendEmail).not.toHaveBeenCalled();
  expect(console.error).not.toHaveBeenCalled();
});

test("the order note shows the contact email and phone of the site settings", async () => {
  await sendOrder();

  expect(mocks.renderOrderNote).toHaveBeenCalledWith(
    expect.objectContaining({ id: ORDER_ID }),
    { email: CONTACT_EMAIL, phone: CONTACT_PHONE },
  );
});

test("if the note cannot be drawn the order is still emailed, without it and without saying it is attached", async () => {
  mocks.renderOrderNote.mockRejectedValue(new Error("font missing"));

  expect((await sendOrder()).href).toBe(`/pedidos/${ORDER_ID}?envio=ok`);
  const [distributor] = mocks.sendEmail.mock.calls.map(([email]) => email);
  expect(distributor.attachments).toBeUndefined();
  expect(distributor.text).not.toContain("Adjuntamos");
  expect(console.error).toHaveBeenCalledWith(
    "Could not render the order note",
    expect.objectContaining({ orderId: ORDER_ID }),
  );
});

test("a failed email to the distributor still shows the saved order, with a warning", async () => {
  mocks.sendEmail.mockImplementation(async ({ to }: { to: string }) => {
    if (to === "pedidos@lionel.example") throw new Error("SMTP down");
  });

  expect((await sendOrder()).href).toBe(`/pedidos/${ORDER_ID}?envio=sin-email`);
});

test("a failed copy to the client still counts as sent, and the page does not mention the copy", async () => {
  mocks.sendEmail.mockImplementation(async ({ to }: { to: string }) => {
    if (to === "ana@sol.example") throw new Error("Mailbox full");
  });

  expect((await sendOrder()).href).toBe(`/pedidos/${ORDER_ID}?envio=sin-copia`);
});

test.each([
  ["with a sold-out line", [line(), line({ id: "line-2", soldOut: true })]],
  ["empty", []],
])("a cart %s is not sent", async (_, lines) => {
  mocks.lines = lines;

  expect((await sendOrder()).ok).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

test("a failed email to the distributor logs the order id, to recover it by hand", async () => {
  mocks.sendEmail.mockImplementation(async ({ to }: { to: string }) => {
    if (to === "pedidos@lionel.example") throw new Error("SMTP down");
  });

  await sendOrder();

  expect(console.error).toHaveBeenCalledWith(
    "Could not email the order",
    expect.objectContaining({ orderId: ORDER_ID }),
  );
});

test.each(["ORDER_EMAIL_TO", "SITE_URL"])(
  "a missing %s fails before saving anything",
  async (name) => {
    vi.stubEnv(name, "");

    expect(await sendOrder()).toEqual({
      ok: false,
      message: "No pudimos enviar tu pedido. Probá de nuevo en unos minutos.",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("missing"),
      name,
    );
  },
);

test("a cart emptied meanwhile is reported as empty", async () => {
  mocks.rpc.mockResolvedValue({
    data: null,
    error: { code: "P0002", message: "The cart is empty" },
  });

  expect(await sendOrder()).toEqual({
    ok: false,
    message: "Tu pedido está vacío.",
  });
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

test("an unknown database error is logged and reported as a failed send", async () => {
  mocks.rpc.mockResolvedValue({
    data: null,
    error: { code: "XX000", message: "boom" },
  });

  expect(await sendOrder()).toEqual({
    ok: false,
    message: "No pudimos enviar tu pedido. Probá de nuevo en unos minutos.",
  });
  expect(console.error).toHaveBeenCalled();
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

test("only an approved client sends", async () => {
  mocks.viewer = {
    kind: "user",
    client: {
      status: "pending",
      businessName: "Sol S.R.L.",
      minimumRequired: false,
    },
  };

  expect((await sendOrder()).ok).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("a line that sold out meanwhile is reported, and nothing is emailed", async () => {
  mocks.rpc.mockResolvedValue({
    data: null,
    error: { code: "23514", message: "Sold out" },
  });

  expect(await sendOrder()).toEqual({
    ok: false,
    message: "Quitá los productos agotados para enviar tu pedido.",
  });
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});
