"use server";

import { randomBytes } from "node:crypto";

import { createAnonClient } from "@/auth/anonClient";
import { CAPTCHA_FAILED, captchaToken } from "@/auth/captcha";

type SignUpState = {
  status?: "sent" | "failed";
  email?: string;
  error?: string;
};

// The user never learns this password: they choose the real one in /auth/confirm.
// No metadata is sent: whoever calls the API controls it, and a repeated sign-up with an
// unconfirmed email does not reliably replace it.
export async function signUp(
  _previous: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  const value = formData.get("email");
  const email = typeof value === "string" ? value.trim() : "";
  if (!email) return { error: "Completá este campo." };
  const token = captchaToken(formData);
  if (!token) return { error: CAPTCHA_FAILED };

  try {
    const { error } = await createAnonClient().auth.signUp({
      email,
      password: randomBytes(32).toString("base64url"),
      options: { captchaToken: token },
    });
    // A confirmed email gets user_already_exists. It shows the same screen as a new one, whose
    // text points existing accounts to login, so the form does not tell which emails are registered.
    if (error && error.code !== "user_already_exists") throw error;
  } catch (error) {
    // Code and status only: the message can echo the email.
    const { code, status } = error as { code?: string; status?: number };
    if (code === "captcha_failed") return { error: CAPTCHA_FAILED };
    console.error("Sign-up failed", { code, status });
    return { status: "failed" };
  }

  return { status: "sent", email };
}
