import { beforeEach, expect, test, vi } from "vitest";

import { resetPassword } from "./actions";

const supabase = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  maybeSingle: vi.fn(),
  isAdmin: vi.fn(),
}));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    auth: {
      verifyOtp: supabase.verifyOtp,
      updateUser: supabase.updateUser,
      signInWithPassword: supabase.signInWithPassword,
      signOut: supabase.signOut,
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: supabase.maybeSingle }) }),
    }),
    rpc: supabase.isAdmin,
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const submit = (fields: Record<string, string | undefined> = {}) => {
  const form = new FormData();
  const values = {
    token_hash: "abc",
    password: "supersecret",
    captchaToken: "tok",
    ...fields,
  };
  for (const [name, value] of Object.entries(values)) {
    if (value !== undefined) form.set(name, value);
  }
  return resetPassword({}, form);
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  supabase.verifyOtp.mockResolvedValue({
    data: { user: { id: "u1", email: "shop@example.com" } },
    error: null,
  });
  supabase.updateUser.mockResolvedValue({ error: null });
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  supabase.signOut.mockResolvedValue({ error: null });
  supabase.maybeSingle.mockResolvedValue({
    data: { status: "approved" },
    error: null,
  });
  supabase.isAdmin.mockResolvedValue({ data: false, error: null });
});

test.each(["", "short"])(
  "an invalid password (%j) is rejected before the token is used",
  async (password) => {
    const state = await submit({ password });

    expect(state.error).toBeDefined();
    expect(supabase.verifyOtp).not.toHaveBeenCalled();
  },
);

test("success verifies the recovery token, changes the password, then signs in with it", async () => {
  await expect(submit()).rejects.toThrow("redirect:/");

  expect(supabase.verifyOtp).toHaveBeenCalledWith({
    token_hash: "abc",
    type: "recovery",
  });
  expect(supabase.updateUser).toHaveBeenCalledWith({ password: "supersecret" });
  expect(supabase.signInWithPassword).toHaveBeenCalledWith({
    email: "shop@example.com",
    password: "supersecret",
    options: { captchaToken: "tok" },
  });
  expect(supabase.updateUser.mock.invocationCallOrder[0]).toBeLessThan(
    supabase.signInWithPassword.mock.invocationCallOrder[0],
  );
  expect(supabase.signOut).not.toHaveBeenCalled();
});

test("an admin lands on the panel", async () => {
  supabase.maybeSingle.mockResolvedValue({ data: null, error: null });
  supabase.isAdmin.mockResolvedValue({ data: true, error: null });

  await expect(submit()).rejects.toThrow("redirect:/admin");
});

test.each(["approved", "pending"])(
  "a %s client lands on the home and keeps the session",
  async (status) => {
    supabase.maybeSingle.mockResolvedValue({ data: { status }, error: null });

    await expect(submit()).rejects.toThrow("redirect:/");
    expect(supabase.isAdmin).not.toHaveBeenCalled();
    expect(supabase.signOut).not.toHaveBeenCalled();
  },
);

test("a blocked client changes the password but does not keep the session", async () => {
  supabase.maybeSingle.mockResolvedValue({
    data: { status: "blocked" },
    error: null,
  });

  await expect(submit()).rejects.toThrow("redirect:/ingresar");
  expect(supabase.updateUser).toHaveBeenCalled();
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
});

test("an expired or used token shows the expired link screen", async () => {
  supabase.verifyOtp.mockResolvedValue({
    data: { user: null },
    error: new Error("expired"),
  });

  await expect(submit()).rejects.toThrow("redirect:/auth/restablecer");
  expect(supabase.updateUser).not.toHaveBeenCalled();
});

test("a failing verification request shows the expired link screen", async () => {
  supabase.verifyOtp.mockRejectedValue(new Error("network"));

  await expect(submit()).rejects.toThrow("redirect:/auth/restablecer");
});

test.each([undefined, ""])(
  "a missing or empty token (%j) shows the expired link screen without calling Supabase",
  async (token) => {
    await expect(submit({ token_hash: token })).rejects.toThrow(
      "redirect:/auth/restablecer",
    );
    expect(supabase.verifyOtp).not.toHaveBeenCalled();
  },
);

test("a rejected password change drops the session and shows the failure screen", async () => {
  supabase.updateUser.mockResolvedValue({
    error: { code: "weak_password", message: "weak" },
  });

  await expect(submit()).rejects.toThrow(
    "redirect:/auth/restablecer?error=failed",
  );
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(supabase.signInWithPassword).not.toHaveBeenCalled();
});

test("a failing sign-in keeps the new password and sends the user to log in", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { code: "unexpected_failure" },
  });

  await expect(submit()).rejects.toThrow("redirect:/ingresar");
});

test("typing the current password is not a failure: the user is signed in as usual", async () => {
  supabase.updateUser.mockResolvedValue({
    error: { code: "same_password", message: "same" },
  });

  await expect(submit()).rejects.toThrow("redirect:/");
  expect(supabase.signInWithPassword).toHaveBeenCalled();
  expect(supabase.signOut).not.toHaveBeenCalled();
});

test("a failing client lookup drops the session instead of leaving it half-checked", async () => {
  supabase.maybeSingle.mockResolvedValue({ data: null, error: { code: "x" } });

  await expect(submit()).rejects.toThrow("redirect:/ingresar");
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
});

test.each([undefined, ""])(
  "a missing captcha token (%j) asks to reload and keeps the link unused",
  async (token) => {
    const state = await submit({ captchaToken: token });

    expect(state.captchaError).toContain("Recargá la página");
    expect(state.error).toBeUndefined();
    expect(supabase.verifyOtp).not.toHaveBeenCalled();
    expect(supabase.updateUser).not.toHaveBeenCalled();
  },
);
