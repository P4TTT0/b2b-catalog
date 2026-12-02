import { beforeEach, expect, test, vi } from "vitest";

import { getClientDetail } from "./adminClients";

const mocks = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
  createSessionClient: vi.fn(),
}));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: mocks.createSessionClient,
}));

const ID = "00000000-0000-0000-0000-00000000000a";

const row = {
  id: ID,
  status: "pending",
  business_name: "Business A",
  store_name: "Store A",
  tax_id: "20000000001",
  contact_name: "Contact",
  phone: "11 5555 0000",
  address: "Calle 1",
  city: "CABA",
  postal_code: "1425",
  created_at: "2026-11-03T13:05:00Z",
  approved_at: null,
  updated_at: "2026-11-03T13:05:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createSessionClient.mockResolvedValue({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }),
    }),
    rpc: mocks.rpc,
  });
  mocks.maybeSingle.mockResolvedValue({ data: row, error: null });
  mocks.rpc.mockResolvedValue({ data: "a@example.com", error: null });
});

test("joins the client row with the email read through the admin-only function", async () => {
  expect(await getClientDetail(ID)).toEqual({
    id: ID,
    status: "pending",
    businessName: "Business A",
    storeName: "Store A",
    taxId: "20000000001",
    contactName: "Contact",
    phone: "11 5555 0000",
    email: "a@example.com",
    address: "Calle 1",
    city: "CABA",
    postalCode: "1425",
    createdAt: "2026-11-03T13:05:00Z",
    approvedAt: null,
    updatedAt: "2026-11-03T13:05:00Z",
  });
  expect(mocks.rpc).toHaveBeenCalledWith("get_client_email", {
    p_client_id: ID,
  });
});

test("an unknown client is null and its email is never requested", async () => {
  mocks.maybeSingle.mockResolvedValue({ data: null, error: null });

  expect(await getClientDetail(ID)).toBeNull();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("an id that is not a uuid is null without touching the database", async () => {
  expect(await getClientDetail("abc")).toBeNull();
  expect(mocks.createSessionClient).not.toHaveBeenCalled();
});

test("a caller who is not an admin gets an error, not the data", async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { code: "42501" } });

  await expect(getClientDetail(ID)).rejects.toEqual({ code: "42501" });
});
