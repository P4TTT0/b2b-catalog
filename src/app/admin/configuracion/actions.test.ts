import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { saveSiteSettings } from "./actions";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  select: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => ({ update: mocks.update }),
  }),
}));
vi.mock("next/cache", () => ({ updateTag: mocks.updateTag }));

function form(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const fields = {
    email: "ventas@lionel.example",
    phone: "11 5555 0000",
    instagram: "lionel.distribuidora",
    minOrderNet: "150000",
    ...overrides,
  };
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ select: mocks.select });
  mocks.select.mockResolvedValue({ data: [{ id: true }], error: null });
});

test("an admin saves the settings and the cache is invalidated", async () => {
  expect(await saveSiteSettings(form())).toEqual({
    ok: true,
    message: "Guardamos los cambios.",
  });
  expect(mocks.update).toHaveBeenCalledWith({
    email: "ventas@lionel.example",
    phone: "11 5555 0000",
    instagram: "lionel.distribuidora",
    min_order_net: 150000,
  });
  expect(mocks.updateTag).toHaveBeenCalledWith("site-settings");
});

test("a blank Instagram is saved as none", async () => {
  await saveSiteSettings(form({ instagram: "" }));

  expect(mocks.update).toHaveBeenCalledWith(
    expect.objectContaining({ instagram: null }),
  );
});

test.each<Viewer>([
  { kind: "guest" },
  {
    kind: "user",
    client: { status: "approved", businessName: "x", minimumRequired: false },
  },
])("who is not an admin is rejected without saving (%o)", async (viewer) => {
  mocks.viewer = viewer;

  const result = await saveSiteSettings(form());

  expect(result.ok).toBe(false);
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.updateTag).not.toHaveBeenCalled();
});

test("invalid fields come back with their errors and nothing is saved", async () => {
  const result = await saveSiteSettings(
    form({ email: "x", instagram: "@lionel", minOrderNet: "0" }),
  );

  expect(result.ok).toBe(false);
  expect(Object.keys(result.errors ?? {})).toEqual([
    "email",
    "instagram",
    "minOrderNet",
  ]);
  expect(mocks.update).not.toHaveBeenCalled();
});

test("an update that touched no row is not reported as saved", async () => {
  mocks.select.mockResolvedValue({ data: [], error: null });

  const result = await saveSiteSettings(form());

  expect(result.ok).toBe(false);
  expect(mocks.updateTag).not.toHaveBeenCalled();
});

test("a database failure is reported and the cache is left alone", async () => {
  mocks.select.mockResolvedValue({ data: null, error: { code: "23514" } });

  const result = await saveSiteSettings(form());

  expect(result).toEqual({
    ok: false,
    message: "No pudimos guardar los cambios. Probá de nuevo en unos minutos.",
  });
  expect(mocks.updateTag).not.toHaveBeenCalled();
});

test("the server trims the email itself instead of trusting the form", async () => {
  await saveSiteSettings(form({ email: "  ventas@lionel.example  " }));

  expect(mocks.update).toHaveBeenCalledWith(
    expect.objectContaining({ email: "ventas@lionel.example" }),
  );
});

test("an empty amount is rejected on the server even if the form let it through", async () => {
  const result = await saveSiteSettings(form({ minOrderNet: "" }));

  expect(result.ok).toBe(false);
  expect(Object.keys(result.errors ?? {})).toEqual(["minOrderNet"]);
  expect(mocks.update).not.toHaveBeenCalled();
});
