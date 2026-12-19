import { beforeEach, expect, test, vi } from "vitest";

import { logInAdmin } from "./logInAdmin";

const supabase = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    auth: {
      signInWithPassword: supabase.signInWithPassword,
      signOut: supabase.signOut,
    },
    rpc: supabase.rpc,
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
    email: "admin@example.com",
    password: "secret",
    captchaToken: "tok",
    ...fields,
  };
  for (const [name, value] of Object.entries(values)) form.set(name, value);
  return logInAdmin({}, form);
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  supabase.signOut.mockResolvedValue({ error: null });
  supabase.rpc.mockResolvedValue({ data: true, error: null });
});

test("an admin stays signed in and goes to the panel", async () => {
  await expect(submit()).rejects.toThrow("redirect:/admin");
  expect(supabase.rpc).toHaveBeenCalledWith("is_admin");
  expect(supabase.signOut).not.toHaveBeenCalled();
});

test("a user who is not an admin is signed out and gets the wrong-credentials message", async () => {
  supabase.rpc.mockResolvedValue({ data: false, error: null });

  const state = await submit();
  expect(state).toEqual({
    error: "El email o la contraseña no son correctos.",
  });
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
});

test("wrong credentials get an admin message, with no mention of registering", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { code: "invalid_credentials", status: 400 },
  });

  const state = await submit();
  expect(state.error).toBe("El email o la contraseña no son correctos.");
  expect(supabase.rpc).not.toHaveBeenCalled();
});

test("any other sign-in error is a failure message", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { code: "unexpected_failure", status: 500 },
  });

  const state = await submit();
  expect(state.error).toBe(
    "No pudimos ingresar. Probá de nuevo en unos minutos.",
  );
});

test.each<Record<string, string>>([{ email: "" }, { password: "" }])(
  "empty fields ask to fill them with no Supabase call (%o)",
  async (fields) => {
    const state = await submit(fields);

    expect(state).toEqual({ error: "Completá tu email y tu contraseña." });
    expect(supabase.signInWithPassword).not.toHaveBeenCalled();
  },
);

test("a failed admin check signs out and logs only code and status", async () => {
  supabase.rpc.mockResolvedValue({
    data: null,
    error: { code: "x", status: 500, message: "admin@example.com" },
  });

  const state = await submit();
  expect(state.error).toBe(
    "No pudimos ingresar. Probá de nuevo en unos minutos.",
  );
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(console.error).toHaveBeenCalledWith("Admin login failed", {
    code: "x",
    status: 500,
  });
});

test("the captcha token travels with the sign-in, and a rejected one asks to reload", async () => {
  await expect(submit({ captchaToken: "tok-1" })).rejects.toThrow("redirect:");
  expect(supabase.signInWithPassword).toHaveBeenCalledWith({
    email: "admin@example.com",
    password: "secret",
    options: { captchaToken: "tok-1" },
  });

  supabase.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { code: "captcha_failed" },
  });
  const state = await submit();
  expect(state.error).toContain("Recargá la página");
});
