import { beforeEach, expect, it, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { getCatalogClient } from "./supabase";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "guest" } as Viewer,
  session: { name: "session" },
  anon: { name: "anon" },
}));
vi.mock("@/auth/viewer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/viewer")>()),
  getViewer: async () => mocks.viewer,
}));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => mocks.session,
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => mocks.anon }));

const user = (status: "pending" | "approved" | "blocked"): Viewer => ({
  kind: "user",
  client: { status, businessName: "x", minimumRequired: false },
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "key");
});

it.each([
  ["an approved client", user("approved")],
  ["an admin", { kind: "admin" } as Viewer],
])("reads with the session of %s", async (_name, viewer) => {
  mocks.viewer = viewer;

  expect(await getCatalogClient()).toBe(mocks.session);
});

it.each([
  ["a guest", { kind: "guest" } as Viewer],
  ["a pending client", user("pending")],
  ["a blocked client", user("blocked")],
  ["a user without a client", { kind: "user", client: null } as Viewer],
])("reads as anon for %s", async (_name, viewer) => {
  mocks.viewer = viewer;

  expect(await getCatalogClient()).toBe(mocks.anon);
});
