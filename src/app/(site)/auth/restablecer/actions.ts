"use server";

import { redirect } from "next/navigation";

import { CAPTCHA_FAILED, captchaToken } from "@/auth/captcha";
import { createSessionClient } from "@/auth/sessionClient";
import { signIn } from "@/auth/signIn";
import { validatePassword } from "../confirm/registration";

type ResetState = { error?: string; captchaError?: string };

// A page without a token reads as an expired link.
const EXPIRED = "/auth/restablecer";
const FAILED = "/auth/restablecer?error=failed";

export async function resetPassword(
  _previous: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const tokenHash = formData.get("token_hash");
  if (typeof tokenHash !== "string" || !tokenHash) redirect(EXPIRED);

  // Before verifyOtp: a bad password must not use up the token.
  const password = String(formData.get("password") ?? "");
  const error = validatePassword(password);
  if (error) return { error };

  // Also before verifyOtp: the sign-in at the end needs the token, and the link must not be spent without it.
  const captcha = captchaToken(formData);
  if (!captcha) return { captchaError: CAPTCHA_FAILED };

  redirect(await replacePassword(tokenHash, password, captcha));
}

// Returns where to send the user next.
async function replacePassword(
  tokenHash: string,
  password: string,
  captcha: string,
) {
  const supabase = await createSessionClient();

  let email: string;
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });
    if (error || !data.user) return EXPIRED;
    email = data.user.email!;
  } catch {
    return EXPIRED;
  }

  try {
    const { error } = await supabase.auth.updateUser({ password });
    // The typed password is already the current one: nothing to change, and the token is spent either way.
    if (error && error.code !== "same_password") throw error;
  } catch (error) {
    logFailure("Updating the password failed", error);
    // verifyOtp signed this browser in with a session that must not outlive the failure.
    await dropSession(supabase);
    return FAILED;
  }

  // Auth deletes every session of the user when the password changes, including the one from verifyOtp
  // (see confirm/actions.ts), so the user signs in again. If it fails the password stays changed and they log in by hand.
  try {
    const result = await signIn(supabase, email, password, captcha);
    if ("failure" in result) return "/ingresar";

    // Same rules as the logins: a blocked client does not keep the session.
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("status")
      .eq("id", result.user.id)
      .maybeSingle<{ status: string }>();
    if (clientError) throw clientError;
    if (client?.status === "blocked") {
      await dropSession(supabase);
      return "/ingresar";
    }
    if (client) return "/";

    const { data: admin, error: adminError } = await supabase.rpc("is_admin");
    if (adminError) throw adminError;
    return admin === true ? "/admin" : "/";
  } catch (error) {
    logFailure("Signing in after the password change failed", error);
    await dropSession(supabase);
    return "/ingresar";
  }
}

// Clears this browser's session cookies only.
async function dropSession(
  client: Awaited<ReturnType<typeof createSessionClient>>,
) {
  try {
    await client.auth.signOut({ scope: "local" });
  } catch (error) {
    logFailure("Dropping the session failed", error);
  }
}

function logFailure(label: string, error: unknown) {
  const { code, message } = error as { code?: string; message?: string };
  console.error(label, { code, message });
}
