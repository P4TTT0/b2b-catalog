"use client";

import { MailCheck } from "lucide-react";
import { useActionState, useState, type ReactNode } from "react";

import { Alert } from "@/ui/Alert";
import { Button } from "@/ui/Button";
import { HelpTip } from "@/ui/HelpTip";
import { TextField } from "@/ui/TextField";
import { useCaptcha } from "@/ui/useCaptcha";

import { AccessSide } from "./AccessSide";
import { signUp } from "./signUp";

// contact: the distributor's email link, a server component passed in because this one runs in the browser.
export function SignUpForm({ contact }: { contact: ReactNode }) {
  const [state, action, pending] = useActionState(signUp, {});
  const [email, setEmail] = useState("");
  const captcha = useCaptcha(state, "row-start-2 self-end");

  if (state.status === "sent") {
    return (
      <AccessSide side="signup">
        <div className="row-span-5 flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center mr-0.75 mb-0.75 justify-center rounded-full border-2 border-navy bg-celeste text-navy shadow-[3px_3px_0_var(--color-navy)]">
              <MailCheck aria-hidden="true" className="size-6" />
            </span>
            <h2
              ref={(heading) => heading?.focus()}
              tabIndex={-1}
              className="text-section text-navy outline-none"
            >
              Revisá tu email
            </h2>
          </div>
          <p>
            Te enviamos un link a <strong>{state.email}</strong> para seguir con
            el registro.
          </p>
          <p className="text-small text-muted">
            Si tu comercio ya tiene una cuenta, ingresá o recuperá tu
            contraseña.
          </p>
        </div>
      </AccessSide>
    );
  }

  return (
    <AccessSide side="signup">
      <h2 className="access-title text-section text-navy">¿Sos nuevo?</h2>
      <p>Dejanos tu email y te mandamos un link para registrar tu comercio.</p>
      <form
        action={action}
        className="row-span-3 grid grid-rows-subgrid gap-y-4"
      >
        <div className="flex flex-col gap-4">
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="tu@comercio.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={state.error}
            help={
              <HelpTip label="Qué pasa después">
                Después completás los datos del comercio y elegís tu contraseña.
              </HelpTip>
            }
          />
          {/* Gone while a new attempt is on its way: it speaks of the previous one. */}
          {state.status === "failed" && !pending && (
            <Alert title="No pudimos crear tu cuenta.">
              <p>
                Si tu comercio ya está registrado, ingresá o recuperá tu
                contraseña. Si el problema sigue, comunicate con nosotros a{" "}
                {contact}.
              </p>
            </Alert>
          )}
        </div>
        {captcha.widget}
        <Button
          type="submit"
          variant="celeste"
          disabled={pending || !captcha.ready || !email.trim()}
          className="access-cta row-start-3 w-full"
        >
          {captcha.label("Continuar")}
        </Button>
      </form>
    </AccessSide>
  );
}
