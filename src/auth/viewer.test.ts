import { beforeEach, describe, expect, it, vi } from "vitest";

import { canSeePrices, getViewer, type Viewer } from "./viewer";

const supabase = vi.hoisted(() => ({
  getUser: vi.fn(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("next/cache", () => ({ io: async () => {} }));
// A pass-through: each call gets a fresh lookup instead of the per-request memo.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
vi.mock("./sessionClient", () => ({
  createSessionClient: async () => ({
    auth: { getUser: supabase.getUser },
    rpc: supabase.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: supabase.maybeSingle }) }),
    }),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  supabase.getUser.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  supabase.maybeSingle.mockResolvedValue({
    data: { status: "approved", business_name: "Librería" },
    error: null,
  });
  supabase.rpc.mockResolvedValue({ data: false, error: null });
});

describe("getViewer", () => {
  it("is a guest without a session, without logging", async () => {
    supabase.getUser.mockResolvedValue({
      data: { user: null },
      error: { name: "AuthSessionMissingError" },
    });

    expect(await getViewer()).toEqual({ kind: "guest" });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("is a guest, and logs only code and status, when reading the user fails", async () => {
    supabase.getUser.mockResolvedValue({
      data: { user: null },
      error: { name: "AuthApiError", code: "x", status: 500, message: "a@b.c" },
    });

    expect(await getViewer()).toEqual({ kind: "guest" });
    expect(console.error).toHaveBeenCalledWith("Could not read the user", {
      code: "x",
      status: 500,
    });
  });

  it("is a user without a client when there is no row", async () => {
    supabase.maybeSingle.mockResolvedValue({ data: null, error: null });

    expect(await getViewer()).toEqual({ kind: "user", client: null });
  });

  it("is an admin when there is no client row and is_admin() says so", async () => {
    supabase.maybeSingle.mockResolvedValue({ data: null, error: null });
    supabase.rpc.mockResolvedValue({ data: true, error: null });

    expect(await getViewer()).toEqual({ kind: "admin" });
    expect(supabase.rpc).toHaveBeenCalledWith("is_admin");
  });

  it("does not ask is_admin() when the user has a client row", async () => {
    await getViewer();

    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it("is a guest when the is_admin() check fails", async () => {
    supabase.maybeSingle.mockResolvedValue({ data: null, error: null });
    supabase.rpc.mockResolvedValue({ data: null, error: { code: "500" } });

    expect(await getViewer()).toEqual({ kind: "guest" });
  });

  it.each(["pending", "approved", "blocked"])(
    "maps a %s client",
    async (status) => {
      supabase.maybeSingle.mockResolvedValue({
        data: { status, business_name: "Librería", minimum_required: true },
        error: null,
      });

      expect(await getViewer()).toEqual({
        kind: "user",
        client: { status, businessName: "Librería", minimumRequired: true },
      });
    },
  );

  it("is a guest when the client lookup fails", async () => {
    supabase.maybeSingle.mockResolvedValue({
      data: null,
      error: { code: "500" },
    });

    expect(await getViewer()).toEqual({ kind: "guest" });
  });
});

describe("canSeePrices", () => {
  const user = (status: "pending" | "approved" | "blocked"): Viewer => ({
    kind: "user",
    client: { status, businessName: "x", minimumRequired: false },
  });

  it("is true only for an approved client", () => {
    expect(canSeePrices(user("approved"))).toBe(true);
    expect(canSeePrices(user("pending"))).toBe(false);
    expect(canSeePrices(user("blocked"))).toBe(false);
    expect(canSeePrices({ kind: "user", client: null })).toBe(false);
    expect(canSeePrices({ kind: "guest" })).toBe(false);
  });

  it("is true for an admin", () => {
    expect(canSeePrices({ kind: "admin" })).toBe(true);
  });
});
