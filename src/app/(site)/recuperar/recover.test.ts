import { beforeEach, expect, test, vi } from "vitest";

import { recoverPassword } from "./recover";

const supabase = vi.hoisted(() => ({
  rpc: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  afterCallbacks: [] as (() => Promise<void> | void)[],
}));
vi.mock("@/auth/adminClient", () => ({
  createAdminClient: () => ({ rpc: supabase.rpc }),
}));
vi.mock("@/auth/anonClient", () => ({
  createAnonClient: () => ({
    auth: { resetPasswordForEmail: supabase.resetPasswordForEmail },
  }),
}));
vi.mock("next/server", () => ({
  after: (callback: () => Promise<void> | void) =>
    supabase.afterCallbacks.push(callback),
}));

const submit = async (email?: string, captchaToken: string | null = "tok") => {
  const form = new FormData();
  if (email !== undefined) form.set("email", email);
  if (captchaToken !== null) form.set("captchaToken", captchaToken);
  const state = await recoverPassword({}, form);
  // after() runs once the response is sent.
  for (const callback of supabase.afterCallbacks.splice(0)) await callback();
  return state;
};

beforeEach(() => {
  vi.clearAllMocks();
  supabase.afterCallbacks.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  supabase.rpc.mockResolvedValue({ data: true, error: null });
  supabase.resetPasswordForEmail.mockResolvedValue({ error: null });
});

test("an eligible email gets the recovery link", async () => {
  const state = await submit(" shop@example.com ");

  expect(state).toEqual({ status: "sent" });
  expect(supabase.rpc).toHaveBeenCalledWith("can_recover_password", {
    p_email: "shop@example.com",
  });
  expect(supabase.resetPasswordForEmail).toHaveBeenCalledWith(
    "shop@example.com",
    { captchaToken: "tok" },
  );
});

// A sign-up that never completed registration, or an address nobody owns: same answer, no email.
test("an ineligible email gets the same answer and no email", async () => {
  supabase.rpc.mockResolvedValue({ data: false, error: null });

  const state = await submit("nobody@example.com");

  expect(state).toEqual({ status: "sent" });
  expect(supabase.resetPasswordForEmail).not.toHaveBeenCalled();
});

test("the work happens after the response, so every email answers equally fast", async () => {
  const form = new FormData();
  form.set("email", "shop@example.com");
  form.set("captchaToken", "tok");

  await recoverPassword({}, form);

  expect(supabase.rpc).not.toHaveBeenCalled();
  expect(supabase.resetPasswordForEmail).not.toHaveBeenCalled();
  expect(supabase.afterCallbacks).toHaveLength(1);
});

// Rate limits only fail for real users, so showing them would reveal which emails exist.
test.each([
  [
    "a rate limit",
    () =>
      supabase.resetPasswordForEmail.mockResolvedValue({
        error: { code: "over_email_send_rate_limit", status: 429 },
      }),
  ],
  [
    "a failing eligibility check",
    () => supabase.rpc.mockResolvedValue({ data: null, error: { code: "x" } }),
  ],
  [
    "a network error",
    () => supabase.resetPasswordForEmail.mockRejectedValue(new Error("down")),
  ],
])("%s still answers the same and logs no email", async (_name, fail) => {
  fail();

  const state = await submit("shop@example.com");

  expect(state).toEqual({ status: "sent" });
  expect(console.error).toHaveBeenCalledOnce();
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
    "shop@example.com",
  );
});

test.each([undefined, "", "   ", "not-an-email"])(
  "an invalid email (%j) shows an error and does nothing",
  async (email) => {
    const state = await submit(email);

    expect(state.error).toBeDefined();
    expect(state.status).toBeUndefined();
    expect(supabase.afterCallbacks).toHaveLength(0);
    expect(supabase.rpc).not.toHaveBeenCalled();
  },
);

// The same for every email: the check happens before anything depends on whether the email is registered.
test.each([null, ""])(
  "a missing captcha token (%j) shows an error before responding, whatever the email",
  async (token) => {
    const state = await submit("shop@example.com", token);

    expect(state.error).toContain("Recargá la página");
    expect(state.status).toBeUndefined();
    expect(supabase.afterCallbacks).toHaveLength(0);
    expect(supabase.rpc).not.toHaveBeenCalled();
  },
);

// A captcha error would only appear for eligible emails, because Auth is called only for them.
test("a captcha that Auth rejects keeps the neutral answer and is only logged", async () => {
  supabase.resetPasswordForEmail.mockResolvedValue({
    error: { code: "captcha_failed", status: 400 },
  });

  const state = await submit("shop@example.com");

  expect(state).toEqual({ status: "sent" });
  expect(console.error).toHaveBeenCalledWith("Password recovery failed", {
    code: "captcha_failed",
    status: 400,
  });
});
