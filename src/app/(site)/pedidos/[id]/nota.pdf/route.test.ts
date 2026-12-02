// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";
import type { Order } from "@/orders/order";

import { GET } from "./route";

const ID = "8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f";

const order: Order = {
  id: ID,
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
  lines: [{ code: "00850", name: "Lápiz negro", quantity: 24, unitPrice: 150 }],
};

const mocks = vi.hoisted(() => ({
  order: null as Order | null,
  viewer: { kind: "guest" } as Viewer,
}));
vi.mock("@/orders/order", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/orders/order")>()),
  getOrder: async () => mocks.order,
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("@/settings/siteSettings", () => ({
  getSiteSettings: async () => ({
    email: "contacto@lionel.example",
    phone: "11 5555 0000",
    minOrderNet: 130_000,
    instagram: null,
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
  notFound: () => {
    throw new Error("not-found");
  },
}));

const visit = () =>
  GET(new Request(`https://lionel.example/pedidos/${ID}/nota.pdf`), {
    params: Promise.resolve({ id: ID }),
  } as Parameters<typeof GET>[1]);

beforeEach(() => {
  mocks.order = order;
  mocks.viewer = { kind: "user", client: null };
});

test("an order the viewer can open comes back as a PDF to show in the browser", async () => {
  const response = await visit();

  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  expect(response.headers.get("Content-Disposition")).toBe(
    'inline; filename="pedido-14-11-2026.pdf"',
  );
  const body = Buffer.from(await response.arrayBuffer());
  expect(body.subarray(0, 5).toString()).toBe("%PDF-");
});

test("an order that does not exist for a signed-in viewer is a 404", async () => {
  mocks.order = null;

  await expect(visit()).rejects.toThrow("not-found");
});

test("a guest goes to the login and comes back to the order's page", async () => {
  mocks.order = null;
  mocks.viewer = { kind: "guest" };

  await expect(visit()).rejects.toThrow(
    `redirect:/ingresar?next=${encodeURIComponent(`/pedidos/${ID}`)}`,
  );
});
