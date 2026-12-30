import { beforeEach, expect, test, vi } from "vitest";

import { confirmEmail } from "./actions";

const supabase = vi.hoisted(() => ({
  createClient: vi.fn(),
  verifyOtp: vi.fn(),
  rpc: vi.fn(),
  updateUserById: vi.fn(),
  deleteUser: vi.fn(),
  signOut: vi.fn(),
  signInWithPassword: vi.fn(),
  existing: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: supabase.createClient,
}));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    auth: {
      verifyOtp: supabase.verifyOtp,
      signOut: supabase.signOut,
      signInWithPassword: supabase.signInWithPassword,
    },
  }),
}));
const email = vi.hoisted(() => ({ sendEmail: vi.fn() }));
vi.mock("@/email/sendEmail", () => email);
const catalog = vi.hoisted(() => ({ getClient: vi.fn() }));
vi.mock("@/catalog/supabase", () => catalog);
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const afterCallbacks = vi.hoisted(() => [] as (() => Promise<void> | void)[]);
vi.mock("next/server", () => ({
  after: (callback: () => Promise<void> | void) =>
    afterCallbacks.push(callback),
}));

const valid = {
  token_hash: "abc",
  business_name: "Business",
  store_name: "Store",
  contact_name: "Contact",
  phone: "11 5555 0000",
  tax_id: "20-12345678-6",
  address: "Calle 1",
  city: "CABA",
  postal_code: "c1425abc",
  password: "supersecret",
  captchaToken: "tok",
};

const submit = (overrides: Record<string, string | undefined> = {}) => {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ...valid, ...overrides })) {
    if (value !== undefined) form.set(name, value);
  }
  return confirmEmail({}, form);
};

// after() runs once the response is sent.
const runAfterCallbacks = async () => {
  for (const callback of afterCallbacks.splice(0)) await callback();
};

beforeEach(() => {
  vi.clearAllMocks();
  afterCallbacks.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("SUPABASE_SECRET_KEY", "secret-key");
  vi.stubEnv("SITE_URL", "https://shop.example");
  vi.stubEnv("ORDER_EMAIL_TO", "admin@example.com");
  email.sendEmail.mockResolvedValue(undefined);
  supabase.verifyOtp.mockResolvedValue({
    data: { user: { id: "user-1", email: "shop@example.com" } },
    error: null,
  });
  supabase.rpc.mockResolvedValue({ error: null });
  supabase.updateUserById.mockResolvedValue({ error: null });
  supabase.deleteUser.mockResolvedValue({ error: null });
  supabase.signOut.mockResolvedValue({ error: null });
  supabase.signInWithPassword.mockResolvedValue({ error: null });
  supabase.existing.mockResolvedValue({ data: null, error: null });
  supabase.createClient.mockReturnValue({
    rpc: supabase.rpc,
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: supabase.existing }),
      }),
    }),
    auth: {
      admin: {
        updateUserById: supabase.updateUserById,
        deleteUser: supabase.deleteUser,
      },
    },
  });
});

const failed = "redirect:/registro/confirmado?error=failed";

test("invalid input returns the errors and the values, and keeps the token unused", async () => {
  const state = await submit({ tax_id: "123", password: "short", city: " " });

  expect(state.errors).toEqual({
    tax_id: "El CUIT tiene 11 dígitos.",
    city: "Completá este campo.",
    password: "La contraseña debe tener al menos 8 caracteres.",
  });
  expect(state.values?.business_name).toBe("Business");
  expect(state).not.toHaveProperty("password");
  expect(supabase.createClient).not.toHaveBeenCalled();
  expect(supabase.verifyOtp).not.toHaveBeenCalled();
});

test("a missing secret key fails before the token is used", async () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", "");
  supabase.createClient.mockImplementation((_url: string, key: string) => {
    if (key === "") throw new Error("supabaseKey is required.");
    return {};
  });

  await expect(submit()).rejects.toThrow("supabaseKey is required.");
  expect(supabase.verifyOtp).not.toHaveBeenCalled();
});

test("a CUIT with a wrong check digit is rejected before the token is used", async () => {
  const state = await submit({ tax_id: "20-12345678-9" });

  expect(state.errors?.tax_id).toBe(
    "Revisá el CUIT: el último dígito no coincide.",
  );
  expect(supabase.verifyOtp).not.toHaveBeenCalled();
});

test("a postal code that is neither 4 digits nor a CPA is rejected", async () => {
  const state = await submit({ postal_code: "14" });

  expect(state.errors?.postal_code).toBeDefined();
  expect(supabase.verifyOtp).not.toHaveBeenCalled();
});

test("success verifies the token, registers the client, then sets the password", async () => {
  await expect(submit()).rejects.toThrow("redirect:/registro/confirmado");

  expect(supabase.verifyOtp).toHaveBeenCalledWith({
    token_hash: "abc",
    type: "email",
  });
  expect(supabase.rpc).toHaveBeenCalledWith("register_client", {
    p_user_id: "user-1",
    business_name: "Business",
    store_name: "Store",
    contact_name: "Contact",
    phone: "11 5555 0000",
    tax_id: "20123456786",
    address: "Calle 1",
    city: "CABA",
    postal_code: "C1425ABC",
  });
  expect(supabase.updateUserById).toHaveBeenCalledWith("user-1", {
    password: "supersecret",
  });
  expect(supabase.verifyOtp.mock.invocationCallOrder[0]).toBeLessThan(
    supabase.rpc.mock.invocationCallOrder[0],
  );
  expect(supabase.rpc.mock.invocationCallOrder[0]).toBeLessThan(
    supabase.updateUserById.mock.invocationCallOrder[0],
  );
  expect(supabase.signOut).not.toHaveBeenCalled();
  expect(supabase.deleteUser).not.toHaveBeenCalled();
  expect(catalog.getClient).not.toHaveBeenCalled();
});

// Changing the password makes Auth delete every session of the user, including the one from verifyOtp:
// without a new sign-in after the change, the user lands on the confirmation page logged out.
test("after the password change the user is signed in again with it", async () => {
  await expect(submit()).rejects.toThrow("redirect:/registro/confirmado");

  expect(supabase.signInWithPassword).toHaveBeenCalledWith({
    email: "shop@example.com",
    password: "supersecret",
    options: { captchaToken: "tok" },
  });
  expect(supabase.updateUserById.mock.invocationCallOrder[0]).toBeLessThan(
    supabase.signInWithPassword.mock.invocationCallOrder[0],
  );
});

test("a failing sign-in keeps the registration and still shows the confirmation", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    error: { code: "x", message: "sign in failed" },
  });

  await expect(submit()).rejects.toThrow("redirect:/registro/confirmado");
  expect(supabase.deleteUser).not.toHaveBeenCalled();
  expect(console.error).toHaveBeenCalledWith(
    "Signing in after registration failed",
    { code: "x", message: "sign in failed" },
  );
});

test("an expired or used token shows the expired link message", async () => {
  supabase.verifyOtp.mockResolvedValue({
    data: { user: null },
    error: new Error("expired"),
  });

  await expect(submit()).rejects.toThrow(
    "redirect:/registro/confirmado?error=expired",
  );
  expect(supabase.rpc).not.toHaveBeenCalled();
  expect(supabase.deleteUser).not.toHaveBeenCalled();
});

test("a failing verification request shows the expired link message", async () => {
  supabase.verifyOtp.mockRejectedValue(new Error("network"));

  await expect(submit()).rejects.toThrow(
    "redirect:/registro/confirmado?error=expired",
  );
});

test.each([
  ["a unique violation", { code: "23505", message: "duplicate key" }],
  ["a check violation", { code: "23514", message: "check failed" }],
])(
  "%s from register_client deletes the user and shows the generic error",
  async (_name, error) => {
    supabase.rpc.mockResolvedValue({ error });

    await expect(submit()).rejects.toThrow(failed);
    expect(supabase.updateUserById).not.toHaveBeenCalled();
    expect(supabase.deleteUser).toHaveBeenCalledWith("user-1");
    expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(supabase.signOut.mock.invocationCallOrder[0]).toBeLessThan(
      supabase.deleteUser.mock.invocationCallOrder[0],
    );
    expect(console.error).toHaveBeenCalledWith("Client registration failed", {
      code: error.code,
      message: error.message,
    });
  },
);

test("a network error from register_client deletes the user and shows the generic error", async () => {
  supabase.rpc.mockRejectedValue(new Error("network"));

  await expect(submit()).rejects.toThrow(failed);
  expect(supabase.updateUserById).not.toHaveBeenCalled();
  expect(supabase.deleteUser).toHaveBeenCalledWith("user-1");
});

test("a failing password update deletes the user", async () => {
  supabase.updateUserById.mockResolvedValue({
    error: new Error("weak password"),
  });

  await expect(submit()).rejects.toThrow(failed);
  expect(supabase.deleteUser).toHaveBeenCalledWith("user-1");
});

// The guard asks for the clients row first, then for the admins row.
test.each([
  ["a client", [{ id: "user-1" }, null]],
  ["an admin", [null, { user_id: "user-1" }]],
])("%s is left untouched", async (_name, [client, admin]) => {
  supabase.existing
    .mockResolvedValueOnce({ data: client, error: null })
    .mockResolvedValueOnce({ data: admin, error: null });

  await expect(submit()).rejects.toThrow(failed);
  expect(supabase.rpc).not.toHaveBeenCalled();
  expect(supabase.updateUserById).not.toHaveBeenCalled();
  // Only this browser's session goes; the existing user's other sessions stay.
  expect(supabase.signOut).toHaveBeenCalledTimes(1);
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(supabase.deleteUser).not.toHaveBeenCalled();
});

test("when the existing-user check fails nothing is deleted", async () => {
  supabase.existing.mockResolvedValue({
    data: null,
    error: { code: "500", message: "db down" },
  });

  await expect(submit()).rejects.toThrow(failed);
  expect(supabase.rpc).not.toHaveBeenCalled();
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(supabase.deleteUser).not.toHaveBeenCalled();
});

test("a failing deletion still shows the generic error", async () => {
  supabase.rpc.mockResolvedValue({ error: { code: "23505", message: "dup" } });
  supabase.deleteUser.mockRejectedValue(new Error("network"));

  await expect(submit()).rejects.toThrow(failed);
  expect(console.error).toHaveBeenCalledWith("Deleting the user failed", {
    code: undefined,
    message: "network",
  });
});

test.each([undefined, ""])(
  "a missing or empty token (%j) shows the expired link message without calling Supabase",
  async (token) => {
    await expect(submit({ token_hash: token })).rejects.toThrow(
      "redirect:/registro/confirmado?error=expired",
    );
    expect(supabase.createClient).not.toHaveBeenCalled();
  },
);

test.each([undefined, ""])(
  "a missing captcha token (%j) asks to reload and keeps the link unused",
  async (token) => {
    const state = await submit({ captchaToken: token });

    expect(state.captchaError).toContain("Recargá la página");
    expect(state.values?.business_name).toBe("Business");
    expect(supabase.verifyOtp).not.toHaveBeenCalled();
    expect(supabase.signInWithPassword).not.toHaveBeenCalled();
  },
);

test("a registered client is announced to the admin once, with a link to the client", async () => {
  await expect(submit()).rejects.toThrow("redirect:/registro/confirmado");
  await runAfterCallbacks();

  expect(email.sendEmail).toHaveBeenCalledTimes(1);
  const sent = email.sendEmail.mock.calls[0][0];
  expect(sent.to).toBe("admin@example.com");
  expect(sent.subject).toBe("Nuevo cliente para aprobar: Store");
  expect(sent.html).toContain("Business");
  expect(sent.text).toContain("CUIT: 20-12345678-6");
  expect(sent.text).toContain("https://shop.example/admin/clientes/user-1");
});

test.each([
  ["invalid input", async () => submit({ city: " " })],
  ["a missing captcha", async () => submit({ captchaToken: "" })],
])("%s sends no notice to the admin", async (_name, run) => {
  await run();
  await runAfterCallbacks();

  expect(email.sendEmail).not.toHaveBeenCalled();
});

test("a failing registration sends no notice to the admin", async () => {
  supabase.rpc.mockResolvedValue({ error: { code: "23505", message: "x" } });

  await expect(submit()).rejects.toThrow(failed);
  await runAfterCallbacks();

  expect(email.sendEmail).not.toHaveBeenCalled();
});

test("a failing password update sends no notice to the admin", async () => {
  supabase.updateUserById.mockResolvedValue({ error: { code: "x" } });

  await expect(submit()).rejects.toThrow(failed);
  await runAfterCallbacks();

  expect(email.sendEmail).not.toHaveBeenCalled();
});

test("the notice goes out after the response, so a slow mail server never delays the user", async () => {
  await expect(submit()).rejects.toThrow("redirect:/registro/confirmado");

  expect(supabase.signInWithPassword).toHaveBeenCalled();
  expect(email.sendEmail).not.toHaveBeenCalled();

  await runAfterCallbacks();
  expect(email.sendEmail).toHaveBeenCalledTimes(1);
});

test.each([
  ["SITE_URL", "ORDER_EMAIL_TO"],
  ["ORDER_EMAIL_TO", "SITE_URL"],
])("without %s no notice is sent and the log names it", async (missing) => {
  vi.stubEnv(missing, "");

  await expect(submit()).rejects.toThrow("redirect:/registro/confirmado");
  await runAfterCallbacks();

  expect(email.sendEmail).not.toHaveBeenCalled();
  expect(console.error).toHaveBeenCalledWith(
    "Could not email the new client notice: missing",
    missing,
  );
});

test("a failed notice logs no email address", async () => {
  email.sendEmail.mockRejectedValue(
    Object.assign(new Error("rejected shop@example.com"), {
      code: "EENVELOPE",
      responseCode: 550,
    }),
  );

  await expect(submit()).rejects.toThrow("redirect:/registro/confirmado");
  await runAfterCallbacks();

  expect(console.error).toHaveBeenCalledWith(
    "Could not email the new client notice",
    { userId: "user-1", code: "EENVELOPE", status: 550 },
  );
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
    "@",
  );
});

test("a user that already has a client sends no second notice", async () => {
  supabase.existing.mockResolvedValue({ data: { id: "user-1" }, error: null });

  await expect(submit()).rejects.toThrow(failed);
  await runAfterCallbacks();

  expect(email.sendEmail).not.toHaveBeenCalled();
});

test.each([
  [
    "throws",
    () =>
      email.sendEmail.mockImplementation(() => {
        throw new Error("smtp down");
      }),
  ],
  ["rejects", () => email.sendEmail.mockRejectedValue(new Error("smtp down"))],
])("the registration finishes when the notice %s", async (_name, arrange) => {
  arrange();

  await expect(submit()).rejects.toThrow("redirect:/registro/confirmado");
  await runAfterCallbacks();

  expect(supabase.deleteUser).not.toHaveBeenCalled();
  expect(supabase.signInWithPassword).toHaveBeenCalled();
});
