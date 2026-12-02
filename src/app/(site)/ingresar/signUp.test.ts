import { beforeEach, expect, test, vi } from "vitest";

import { signUp } from "./signUp";

const supabase = vi.hoisted(() => ({
  createClient: vi.fn(),
  signUp: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: supabase.createClient,
}));

const submit = (
  email: string | undefined,
  captchaToken: string | null = "tok",
) => {
  const form = new FormData();
  if (email !== undefined) form.set("email", email);
  if (captchaToken !== null) form.set("captchaToken", captchaToken);
  return signUp({}, form);
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  supabase.signUp.mockResolvedValue({ error: null });
  supabase.createClient.mockReturnValue({ auth: { signUp: supabase.signUp } });
});

test("signs up with the email, a random password and no metadata", async () => {
  const state = await submit(" shop@example.com ");

  expect(state).toEqual({ status: "sent", email: "shop@example.com" });
  expect(supabase.signUp).toHaveBeenCalledTimes(1);
  const credentials = supabase.signUp.mock.calls[0][0];
  expect(Object.keys(credentials).sort()).toEqual([
    "email",
    "options",
    "password",
  ]);
  expect(credentials.email).toBe("shop@example.com");
  expect(credentials.password.length).toBeGreaterThanOrEqual(32);
});

test("every sign-up gets a different password", async () => {
  await submit("a@example.com");
  await submit("b@example.com");

  const [first, second] = supabase.signUp.mock.calls.map(
    ([credentials]) => credentials.password,
  );
  expect(first).not.toBe(second);
});

test("the sign-up client keeps no session", async () => {
  await submit("shop@example.com");

  expect(supabase.createClient.mock.calls[0][2]).toEqual({
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
});

test.each([undefined, "", "   "])(
  "a missing or blank email (%j) asks for it without calling Supabase",
  async (email) => {
    const state = await submit(email);

    expect(state).toEqual({ error: "Completá este campo." });
    expect(supabase.createClient).not.toHaveBeenCalled();
  },
);

test("an error response shows the generic failure and logs only code and status", async () => {
  supabase.signUp.mockResolvedValue({
    error: { code: "x", message: "boom shop@example.com", status: 500 },
  });

  const state = await submit("shop@example.com");

  expect(state).toEqual({ status: "failed" });
  expect(console.error).toHaveBeenCalledWith("Sign-up failed", {
    code: "x",
    status: 500,
  });
});

test("an email that already has an account gets the same screen as a new one", async () => {
  supabase.signUp.mockResolvedValue({
    error: { code: "user_already_exists", message: "User already registered" },
  });

  const state = await submit("shop@example.com");

  expect(state).toEqual({ status: "sent", email: "shop@example.com" });
});

test("a network failure shows the same generic failure", async () => {
  supabase.signUp.mockRejectedValue(new Error("network"));

  const state = await submit("shop@example.com");

  expect(state).toEqual({ status: "failed" });
});

test("the captcha token travels with the sign-up", async () => {
  await submit("shop@example.com", "tok-1");

  expect(supabase.signUp.mock.calls[0][0].options).toEqual({
    captchaToken: "tok-1",
  });
});

test.each([null, ""])(
  "a missing captcha token (%j) asks to reload without calling Supabase",
  async (token) => {
    const state = await submit("shop@example.com", token);

    expect(state.error).toContain("Recargá la página");
    expect(supabase.createClient).not.toHaveBeenCalled();
  },
);

test("a captcha that Supabase rejects asks to reload instead of the generic failure", async () => {
  supabase.signUp.mockResolvedValue({
    error: { code: "captcha_failed", status: 400 },
  });

  const state = await submit("shop@example.com");

  expect(state.error).toContain("Recargá la página");
  expect(state.status).toBeUndefined();
});
