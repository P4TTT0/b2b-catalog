import { beforeEach, expect, test, vi } from "vitest";

import { logIn } from "./logIn";

const supabase = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    auth: {
      signInWithPassword: supabase.signInWithPassword,
      signOut: supabase.signOut,
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: supabase.maybeSingle }) }),
    }),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const submit = (fields: Record<string, string> = {}) => {
  const form = new FormData();
  const values = {
    email: "shop@example.com",
    password: "secret",
    next: "/productos/a-100",
    captchaToken: "tok",
    ...fields,
  };
  for (const [name, value] of Object.entries(values)) form.set(name, value);
  return logIn({}, form);
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  supabase.signOut.mockResolvedValue({ error: null });
  supabase.maybeSingle.mockResolvedValue({
    data: { status: "approved" },
    error: null,
  });
});

test.each(["approved", "pending"])(
  "a %s client stays signed in and goes back to the page they came from",
  async (status) => {
    supabase.maybeSingle.mockResolvedValue({ data: { status }, error: null });

    await expect(submit()).rejects.toThrow("redirect:/productos/a-100");
    expect(supabase.signOut).not.toHaveBeenCalled();
  },
);

test("a user without a client row stays signed in", async () => {
  supabase.maybeSingle.mockResolvedValue({ data: null, error: null });

  await expect(submit()).rejects.toThrow("redirect:/productos/a-100");
  expect(supabase.signOut).not.toHaveBeenCalled();
});

test("a blocked client is signed out and told so", async () => {
  supabase.maybeSingle.mockResolvedValue({
    data: { status: "blocked" },
    error: null,
  });

  const state = await submit();
  expect(state).toEqual({ blocked: true });
  expect(supabase.signOut).toHaveBeenCalledTimes(1);
});

test("wrong credentials give a generic error that points newcomers to the sign-up half", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { code: "invalid_credentials", status: 400 },
  });

  const state = await submit();
  expect(state.error).toContain("El email o la contraseña no son correctos.");
  expect(state.error).toContain("Registrá tu comercio en «¿Sos nuevo?»");
  expect(supabase.maybeSingle).not.toHaveBeenCalled();
});

test.each<Record<string, string>>([{ email: "" }, { password: "" }])(
  "empty fields ask to fill them, with no sign-up hint and no Supabase call (%o)",
  async (fields) => {
    const state = await submit(fields);

    expect(state).toEqual({ error: "Completá tu email y tu contraseña." });
    expect(supabase.signInWithPassword).not.toHaveBeenCalled();
  },
);

test("a failed client lookup signs out instead of leaving a half-checked session", async () => {
  supabase.maybeSingle.mockResolvedValue({ data: null, error: { code: "x" } });

  const state = await submit();
  expect(state.error).toBe(
    "No pudimos ingresar. Probá de nuevo en unos minutos.",
  );
  expect(supabase.signOut).toHaveBeenCalledTimes(1);
});

test("an external next goes to the home", async () => {
  await expect(submit({ next: "//evil.com" })).rejects.toThrow("redirect:/");
});

test("the captcha token travels with the sign-in", async () => {
  await expect(submit({ captchaToken: "tok-1" })).rejects.toThrow("redirect:");

  expect(supabase.signInWithPassword).toHaveBeenCalledWith({
    email: "shop@example.com",
    password: "secret",
    options: { captchaToken: "tok-1" },
  });
});

test("a captcha that Supabase rejects asks to reload, not to check the password", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { code: "captcha_failed", status: 400 },
  });

  const state = await submit();

  expect(state.error).toContain("Recargá la página");
  expect(state.error).not.toContain("contraseña no son correctos");
});

test("a missing captcha token asks to reload without calling Supabase", async () => {
  const state = await submit({ captchaToken: "" });

  expect(state.error).toContain("Recargá la página");
  expect(supabase.signInWithPassword).not.toHaveBeenCalled();
});
