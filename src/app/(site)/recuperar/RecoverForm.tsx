"use client";

import { MailCheck } from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/ui/Button";
import { TextField } from "@/ui/TextField";
import { useCaptcha } from "@/ui/useCaptcha";

import { recoverPassword } from "./recover";

export function RecoverForm() {
  const [state, action, pending] = useActionState(recoverPassword, {});
  const captcha = useCaptcha(state);

  if (state.status === "sent") {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <span className="flex size-14 shrink-0 items-center mr-0.75 mb-0.75 justify-center rounded-full border-2 border-navy bg-celeste text-navy shadow-[3px_3px_0_var(--color-navy)]">
            <MailCheck aria-hidden="true" className="size-6" />
          </span>
          <h1
            ref={(heading) => heading?.focus()}
            tabIndex={-1}
            className="text-section text-navy outline-none"
          >
            Revisá tu email
          </h1>
        </div>
        <p>
          Si el email está registrado, te enviamos un enlace para elegir una
          nueva contraseña.
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-section text-navy">Recuperá tu contraseña</h1>
      <p>
        Ingresá el email con el que te registraste y te enviamos un enlace para
        elegir una nueva contraseña.
      </p>
      <form action={action} className="flex flex-col gap-4">
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="tu@comercio.com"
          error={state.error}
        />
        {captcha.widget}
        <Button
          type="submit"
          disabled={pending || !captcha.ready}
          className="w-full"
        >
          {captcha.label("Enviar enlace")}
        </Button>
      </form>
    </>
  );
}
