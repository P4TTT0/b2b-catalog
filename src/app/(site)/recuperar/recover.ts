"use server";

import { after } from "next/server";

import { createAdminClient } from "@/auth/adminClient";
import { createAnonClient } from "@/auth/anonClient";
import { CAPTCHA_FAILED, captchaToken } from "@/auth/captcha";
import { REQUIRED } from "../auth/confirm/registration";

type RecoverState = { status?: "sent"; error?: string };

// The same answer for every valid address, so the screen does not tell which emails are registered.
export async function recoverPassword(
  _previous: RecoverState,
  formData: FormData,
): Promise<RecoverState> {
  const value = formData.get("email");
  const email = typeof value === "string" ? value.trim() : "";
  if (!email) return { error: REQUIRED };
  if (!email.includes("@")) return { error: "Revisá el email." };

  // Before responding and for every email alike. A token Auth rejects can only show up after the response, so it is
  // logged and never shown: a captcha error would tell which emails are eligible.
  const token = captchaToken(formData);
  if (!token) return { error: CAPTCHA_FAILED };

  // Eligibility and sending both run after the response, so every address takes the same time.
  after(() => sendRecoveryLink(email, token));
  return { status: "sent" };
}

async function sendRecoveryLink(email: string, token: string) {
  try {
    // Only users who finished registering, and admins, get a link: a sign-up never confirmed has no password to recover.
    const { data: eligible, error: eligibleError } =
      await createAdminClient().rpc("can_recover_password", {
        p_email: email,
      });
    if (eligibleError) throw eligibleError;
    if (eligible !== true) return;

    // The link comes from the recovery template; Auth rate limits only fail for real users, so the failure is logged and never shown.
    const { error } = await createAnonClient().auth.resetPasswordForEmail(
      email,
      {
        captchaToken: token,
      },
    );
    if (error) throw error;
  } catch (error) {
    // Code and status only: the message can echo the email.
    const { code, status } = error as { code?: string; status?: number };
    console.error("Password recovery failed", { code, status });
  }
}
