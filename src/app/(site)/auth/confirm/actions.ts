"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";

import { createAdminClient } from "@/auth/adminClient";
import { CAPTCHA_FAILED, captchaToken } from "@/auth/captcha";
import { createSessionClient } from "@/auth/sessionClient";
import { emailErrorDetails } from "@/email/emailErrorDetails";
import { newClientEmail } from "@/email/newClientEmail";
import { sendEmail } from "@/email/sendEmail";
import { REDIRECTS } from "./redirects";
import { validateRegistration, type Errors, type Values } from "./registration";

export type ConfirmState = {
  values?: Values;
  errors?: Errors;
  captchaError?: string;
};

export async function confirmEmail(
  _previous: ConfirmState,
  formData: FormData,
): Promise<ConfirmState> {
  const tokenHash = formData.get("token_hash");
  if (typeof tokenHash !== "string" || !tokenHash) redirect(REDIRECTS.expired);

  // Before verifyOtp: bad input must not use up the token.
  const { values, password, errors } = validateRegistration(formData);
  if (Object.keys(errors).length > 0) return { values, errors };

  // Also before verifyOtp: the sign-in at the end needs the token, and the link must not be spent without it.
  const captcha = captchaToken(formData);
  if (!captcha) return { values, captchaError: CAPTCHA_FAILED };

  redirect(await register(tokenHash, values, password, captcha));
}

// Returns where to send the user next.
async function register(
  tokenHash: string,
  values: Values,
  password: string,
  captcha: string,
) {
  // Before verifyOtp: a missing secret key must fail with the token unused. Failing after it would
  // leave a confirmed user with no client and the link used up.
  const admin = createAdminClient();
  // The session cookies are written through this client: verifyOtp signs the user in, and the sign-in at the end replaces that session.
  const session = await createSessionClient();

  let userId: string;
  let email: string;
  try {
    const { data, error } = await session.auth.verifyOtp({
      token_hash: tokenHash,
      type: "email",
    });
    if (error || !data.user) return REDIRECTS.expired;
    userId = data.user.id;
    email = data.user.email!;
  } catch {
    return REDIRECTS.expired;
  }

  // Only users this flow created may be deleted below: one that already has a client or is an admin
  // (for example one arriving through a password recovery link) is left untouched. If the check fails, so is the flow.
  try {
    const [clients, admins] = await Promise.all([
      admin.from("clients").select("id").eq("id", userId).maybeSingle(),
      admin
        .from("admins")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);
    if (clients.error) throw clients.error;
    if (admins.error) throw admins.error;
    if (clients.data || admins.data) {
      await dropSession(session);
      return REDIRECTS.failed;
    }
  } catch (error) {
    logFailure("Checking the user failed", error);
    await dropSession(session);
    return REDIRECTS.failed;
  }

  // register_client is service_role only: through the public API it would be a CUIT oracle.
  // The password is set last, by the server. On any failure the user is deleted (the client row
  // goes with it): otherwise a password chosen by someone who signed up with this email first
  // would survive on a confirmed account, and the spent link would leave the user stuck.
  try {
    const registered = await admin.rpc("register_client", {
      p_user_id: userId,
      ...values,
    });
    if (registered.error) throw registered.error;

    const updated = await admin.auth.admin.updateUserById(userId, { password });
    if (updated.error) throw updated.error;
  } catch (error) {
    logFailure("Client registration failed", error);
    // First, so no session cookie outlives the user deleted below.
    await dropSession(session);
    try {
      const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
      if (deleteError) logFailure("Deleting the user failed", deleteError);
    } catch (deleteError) {
      logFailure("Deleting the user failed", deleteError);
    }
    return REDIRECTS.failed;
  }

  // Auth deletes every session of the user when the password changes, including the one verifyOtp
  // created (checked against local Auth), so the user is signed in again with the new password.
  // That also leaves nothing from before the change: someone who signed up with this email first
  // loses their session too. If this fails the registration still stands and the user logs in by hand.
  try {
    const { error } = await session.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken: captcha },
    });
    if (error) throw error;
  } catch (error) {
    logFailure("Signing in after registration failed", error);
  }

  // After the response, so a slow mail server never delays the user.
  after(() => notifyAdmin(userId, email, values));

  return REDIRECTS.confirmed;
}

// The client is already registered, so a failed notice is only logged. This is the one place a client becomes
// pending: the token is single use and a user that already has a client is refused above, so it runs once per client.
async function notifyAdmin(userId: string, email: string, values: Values) {
  try {
    const siteUrl = process.env.SITE_URL;
    const to = process.env.ORDER_EMAIL_TO;
    if (!siteUrl || !to) {
      const missing = [!siteUrl && "SITE_URL", !to && "ORDER_EMAIL_TO"].filter(
        Boolean,
      );
      console.error(
        "Could not email the new client notice: missing",
        missing.join(", "),
      );
      return;
    }
    await sendEmail({
      to,
      ...newClientEmail(siteUrl, { id: userId, email, ...values }),
    });
  } catch (error) {
    console.error("Could not email the new client notice", {
      userId,
      ...emailErrorDetails(error),
    });
  }
}

// Clears this browser's session cookies only: the user may be an existing client with other sessions.
async function dropSession(
  client: Awaited<ReturnType<typeof createSessionClient>>,
) {
  try {
    await client.auth.signOut({ scope: "local" });
  } catch (error) {
    logFailure("Dropping the session failed", error);
  }
}

// Code and message only: the details of a constraint error include the CUIT.
function logFailure(label: string, error: unknown) {
  const { code, message } = error as { code?: string; message?: string };
  console.error(label, { code, message });
}
