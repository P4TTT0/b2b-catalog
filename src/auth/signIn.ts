import type { SupabaseClient } from "@supabase/supabase-js";

type SignInResult =
  | { user: { id: string } }
  | { failure: "wrong_credentials" | "captcha_failed" | "unavailable" };

// The Supabase sign-in and its error classification, shared by the client and admin login. Each screen words its own
// messages. A thrown error (network, bad response) is left to the caller.
export async function signIn(
  supabase: SupabaseClient,
  email: string,
  password: string,
  captchaToken: string | undefined,
): Promise<SignInResult> {
  if (!captchaToken) return { failure: "captcha_failed" };

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken },
  });
  if (error) {
    return {
      failure:
        error.code === "invalid_credentials"
          ? "wrong_credentials"
          : error.code === "captcha_failed"
            ? "captcha_failed"
            : "unavailable",
    };
  }
  return { user: data.user };
}
