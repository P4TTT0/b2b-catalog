"use client";

import { useActionState } from "react";

import { Button } from "@/ui/Button";
import { HelpTip } from "@/ui/HelpTip";
import { PasswordField } from "@/ui/PasswordField";
import { useCaptcha } from "@/ui/useCaptcha";

import { PASSWORD_MIN_LENGTH } from "../confirm/registration";
import { resetPassword } from "./actions";

export function ResetForm({ tokenHash }: { tokenHash: string }) {
  const [state, action, pending] = useActionState(resetPassword, {});
  const captcha = useCaptcha(state);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <PasswordField
        name="password"
        label="Nueva contraseña"
        autoComplete="new-password"
        help={
          <HelpTip label="Requisitos de la contraseña">
            {`Mínimo ${PASSWORD_MIN_LENGTH} caracteres.`}
          </HelpTip>
        }
        error={state.error}
      />
      {state.captchaError && (
        <p role="alert" className="text-small font-bold text-error">
          {state.captchaError}
        </p>
      )}
      {captcha.widget}
      <Button
        type="submit"
        disabled={pending || !captcha.ready}
        className="w-full"
      >
        {captcha.label("Guardar contraseña")}
      </Button>
    </form>
  );
}
