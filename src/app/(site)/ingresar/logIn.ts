"use server";

import { redirect } from "next/navigation";

import { CAPTCHA_FAILED, captchaToken } from "@/auth/captcha";
import { safeNextPath } from "@/auth/nextPath";
import { createSessionClient } from "@/auth/sessionClient";
import { signIn } from "@/auth/signIn";

type LogInState = { error?: string; blocked?: boolean };

// The hint exists because a newcomer may have typed in this half instead of the sign-up one; it names that half rather than
// saying "next to", since on a phone the sign-up is behind its "Soy nuevo" tab.
const WRONG_CREDENTIALS =
  "El email o la contraseña no son correctos. ¿Todavía no tenés cuenta? Registrá tu comercio en «¿Sos nuevo?».";
const EMPTY_FIELDS = "Completá tu email y tu contraseña.";
const FAILED = "No pudimos ingresar. Probá de nuevo en unos minutos.";

const FAILURE_MESSAGES = {
  wrong_credentials: WRONG_CREDENTIALS,
  captcha_failed: CAPTCHA_FAILED,
  unavailable: FAILED,
};

export async function logIn(
  _previous: LogInState,
  formData: FormData,
): Promise<LogInState> {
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

    // A blocked client does not keep the session. Pending clients and users without a client row do:
    // the site tells them what is missing and shows no prices.
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("status")
      .eq("id", result.user.id)
      .maybeSingle<{ status: string }>();
    if (clientError) throw clientError;
    if (client?.status === "blocked") {
      await supabase.auth.signOut({ scope: "local" });
      return { blocked: true };
    }
  } catch (error) {
    const { code, status } = error as { code?: string; status?: number };
    console.error("Login failed", { code, status });
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    return { error: FAILED };
  }

  redirect(safeNextPath(formData.get("next")));
}
