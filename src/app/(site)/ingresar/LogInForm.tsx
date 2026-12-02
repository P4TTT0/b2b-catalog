"use client";

import Link from "next/link";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Alert } from "@/ui/Alert";
import { Button } from "@/ui/Button";
import { PasswordField } from "@/ui/PasswordField";
import { TextField } from "@/ui/TextField";
import { useCaptcha } from "@/ui/useCaptcha";

import { AccessSide } from "./AccessSide";
import { logIn } from "./logIn";

// contact: the distributor's email link, a server component passed in because this one runs in the browser.
export function LogInForm({ contact }: { contact: ReactNode }) {
  const [state, action, pending] = useActionState(logIn, {});
  const [email, setEmail] = useState("");
  const captcha = useCaptcha(state, "row-start-2 self-end");
  const passwordRef = useRef<HTMLInputElement>(null);

  // The approval email links here with the address in the fragment, which never reaches the server logs.
  // It is dropped from the URL so it does not stay in the history or in a shared link.
  useEffect(() => {
    const linked = new URLSearchParams(location.hash.slice(1)).get("email");
    if (!linked) return;
    // The fragment exists only in the browser, so it can be read only after hydration; one extra render is the cost.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEmail(linked);
    passwordRef.current?.focus();
    // history.state, not null: this may run before Next patches replaceState, and Next ignores Back/Forward
    // to an entry whose state lost its router data.
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
  }, []);

  return (
    <AccessSide side="login">
      <h2 className="access-title text-section text-navy">¿Ya sos cliente?</h2>
      <p>Ingresá con tu email y tu contraseña para ver los precios.</p>
      {/* The page it came from is read from the URL when sending, so the form needs nothing from the server and shows at
          once; the action checks it with safeNextPath. */}
      <form
        action={(formData) => {
          formData.set(
            "next",
            new URLSearchParams(location.search).get("next") ?? "/",
          );
          action(formData);
        }}
        className="row-span-3 grid grid-rows-subgrid gap-y-4"
      >
        <div className="flex flex-col gap-4">
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <PasswordField
            label="Contraseña"
            name="password"
            ref={passwordRef}
            autoComplete="current-password"
            error={state.error}
          />
          <Link
            href="/recuperar"
            className="self-start text-small font-bold text-navy underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
          {state.blocked && (
            <Alert title="Tu cuenta está bloqueada.">
              <p>Para saber más, comunicate con nosotros a {contact}.</p>
            </Alert>
          )}
        </div>
        {captcha.widget}
        <Button
          type="submit"
          disabled={pending || !captcha.ready}
          className="access-cta row-start-3 w-full"
        >
          {captcha.label("Ingresar")}
        </Button>
      </form>
    </AccessSide>
  );
}
