import { expect, test, vi } from "vitest";

import type { SupabaseClient } from "@supabase/supabase-js";

import { signIn } from "./signIn";

const clientWith = (result: unknown) =>
  ({
    auth: { signInWithPassword: vi.fn().mockResolvedValue(result) },
  }) as unknown as SupabaseClient;

test("returns the signed-in user and sends the captcha token", async () => {
  const supabase = clientWith({ data: { user: { id: "u1" } }, error: null });

  expect(await signIn(supabase, "a@b.c", "pw", "tok")).toEqual({
    user: { id: "u1" },
  });
  expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
    email: "a@b.c",
    password: "pw",
    options: { captchaToken: "tok" },
  });
});

test("tells wrong credentials and a rejected captcha apart from any other failure", async () => {
  const failure = (code: string) =>
    signIn(
      clientWith({ data: { user: null }, error: { code } }),
      "a@b.c",
      "pw",
      "tok",
    );

  expect(await failure("invalid_credentials")).toEqual({
    failure: "wrong_credentials",
  });
  expect(await failure("captcha_failed")).toEqual({
    failure: "captcha_failed",
  });
  expect(await failure("x")).toEqual({ failure: "unavailable" });
});

test("without a captcha token it fails without calling Supabase", async () => {
  const supabase = clientWith({ data: { user: { id: "u1" } }, error: null });

  expect(await signIn(supabase, "a@b.c", "pw", undefined)).toEqual({
    failure: "captcha_failed",
  });
  expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
});
