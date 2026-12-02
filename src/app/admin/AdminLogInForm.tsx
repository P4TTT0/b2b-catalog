"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";

import { Button } from "@/ui/Button";
import { PasswordField } from "@/ui/PasswordField";
import { TextField } from "@/ui/TextField";
import { useCaptcha } from "@/ui/useCaptcha";

import { logInAdmin } from "./logInAdmin";

export function AdminLogInForm() {
  const [state, action, pending] = useActionState(logInAdmin, {});
  const [email, setEmail] = useState("");
  const captcha = useCaptcha(state);

  return (
    <section className="relative isolate mx-auto flex w-full max-w-md flex-col gap-4 rounded-lg border-2 bg-white p-6 shadow-hard sm:p-8">
      {/* Decorative watermark: -z-10 inside the isolated card paints it over the white background but under every field. */}
      <Image
        src="/brand/mark.svg"
        alt=""
        width={128}
        height={128}
        className="pointer-events-none absolute top-3 right-4 -z-10 size-32 opacity-10 grayscale"
      />
      <h1 className="text-section text-navy">Panel de administración</h1>
      <form action={action} className="flex flex-col gap-4">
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
          autoComplete="current-password"
          error={state.error}
        />
        <Link
          href="/recuperar"
          className="self-start text-small font-bold text-navy underline"
        >
          ¿Olvidaste tu contraseña?
        </Link>
        {captcha.widget}
        <Button
          type="submit"
          disabled={pending || !captcha.ready}
          className="w-full"
        >
          {captcha.label("Ingresar")}
        </Button>
      </form>
    </section>
  );
}
