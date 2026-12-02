"use server";

import { redirect } from "next/navigation";

import { captchaToken, CAPTCHA_FAILED } from "@/auth/captcha";
import { createSessionClient } from "@/auth/sessionClient";
import { signIn } from "@/auth/signIn";

type AdminLogInState = { error?: string };

const WRONG_CREDENTIALS = "El email o la contraseña no son correctos.";
const EMPTY_FIELDS = "Completá tu email y tu contraseña.";
const FAILED = "No pudimos ingresar. Probá de nuevo en unos minutos.";

const FAILURE_MESSAGES = {
  wrong_credentials: WRONG_CREDENTIALS,
  captcha_failed: CAPTCHA_FAILED,
  unavailable: FAILED,
};

export async function logInAdmin(
  _previous: AdminLogInState,
  formData: FormData,
): Promise<AdminLogInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: EMPTY_FIELDS };

  const supabase = await createSessionClient();
  try {
    const result = await signIn(
      supabase,
      email,
      password,
      captchaToken(formData),
    );
    if ("failure" in result) {
      return { error: FAILURE_MESSAGES[result.failure] };
    }

    const { data: admin, error: adminError } = await supabase.rpc("is_admin");
    if (adminError) throw adminError;
    if (admin !== true) {
      // The same message as wrong credentials: this screen must not reveal that the email belongs to a client.
      await supabase.auth.signOut({ scope: "local" });
      return { error: WRONG_CREDENTIALS };
    }
  } catch (error) {
    const { code, status } = error as { code?: string; status?: number };
    console.error("Admin login failed", { code, status });
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    return { error: FAILED };
  }

  redirect("/admin");
}
