"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/ui/Button";
import { HelpTip } from "@/ui/HelpTip";
import { PasswordField } from "@/ui/PasswordField";
import { TextField } from "@/ui/TextField";
import { useCaptcha } from "@/ui/useCaptcha";

import { confirmEmail, type ConfirmState } from "./actions";
import { FIELDS, PASSWORD_MIN_LENGTH, type Field } from "./registration";

// Below 560px every field takes the whole row.
const SPANS = {
  6: "col-span-6",
  4: "col-span-6 min-[560px]:col-span-4",
  3: "col-span-6 min-[560px]:col-span-3",
  2: "col-span-6 min-[560px]:col-span-2",
};

type Placement = {
  name: Field;
  span: keyof typeof SPANS;
  placeholder: string;
  type?: "tel";
  help?: { label: string; text: string };
};

const SECTIONS: { title: string; fields: Placement[] }[] = [
  {
    title: "Tu comercio",
    fields: [
      {
        name: "business_name",
        span: 6,
        placeholder: "Librería San Martín S.R.L.",
        help: {
          label: "Qué es la razón social",
          text: "El nombre legal que figura en tu constancia de ARCA. Puede ser distinto del nombre del comercio.",
        },
      },
      { name: "store_name", span: 3, placeholder: "Librería El Lápiz" },
      {
        name: "tax_id",
        span: 3,
        placeholder: "20-12345678-6",
        help: {
          label: "Dónde encuentro el CUIT",
          text: "Está en tu constancia de inscripción. Podés escribirlo con o sin guiones.",
        },
      },
    ],
  },
  {
    title: "Contacto",
    fields: [
      { name: "contact_name", span: 3, placeholder: "María González" },
      { name: "phone", span: 3, placeholder: "11 5555 0000", type: "tel" },
    ],
  },
  {
    title: "Dirección de entrega",
    fields: [
      { name: "address", span: 6, placeholder: "Av. Corrientes 1234" },
      { name: "city", span: 4, placeholder: "CABA" },
      {
        name: "postal_code",
        span: 2,
        placeholder: "1425",
        help: {
          label: "Formato del código postal",
          text: "4 dígitos (1425) o el CPA completo (C1425ABC).",
        },
      },
    ],
  },
];

export function ConfirmForm({ tokenHash }: { tokenHash: string }) {
  const [state, action, pending] = useActionState<ConfirmState, FormData>(
    confirmEmail,
    {},
  );
  const { values, errors = {} } = state;
  const captcha = useCaptcha(state, "col-span-6");
  const form = useRef<HTMLFormElement>(null);

  // The sections are tall: glide to the first invalid field, in form order, and focus it.
  // With reduced motion it jumps there instead.
  useEffect(() => {
    const field = form.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    if (!field) return;
    field.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    field.focus({ preventScroll: true });
  }, [state]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-6">
      <input type="hidden" name="token_hash" value={tokenHash} />
      {SECTIONS.map(({ title, fields }, index) => (
        <Section key={title} number={index + 1} title={title}>
          {fields.map(({ name, span, placeholder, type, help }) => {
            const { label, autoComplete } = FIELDS.find(
              (field) => field.name === name,
            )!;
            return (
              <TextField
                key={name}
                name={name}
                type={type}
                label={label}
                autoComplete={autoComplete}
                placeholder={placeholder}
                defaultValue={values?.[name]}
                error={errors[name]}
                help={help && <HelpTip label={help.label}>{help.text}</HelpTip>}
                className={SPANS[span]}
              />
            );
          })}
        </Section>
      ))}
      <Section number={SECTIONS.length + 1} title="Tu contraseña">
        <PasswordField
          name="password"
          label="Elegí una contraseña"
          autoComplete="new-password"
          help={
            <HelpTip label="Requisitos de la contraseña">
              {`Mínimo ${PASSWORD_MIN_LENGTH} caracteres. La vas a usar para ingresar.`}
            </HelpTip>
          }
          error={errors.password}
          className="col-span-6"
        />
        {state.captchaError && (
          <p
            role="alert"
            className="col-span-6 text-small font-bold text-error"
          >
            {state.captchaError}
          </p>
        )}
        {captcha.widget}
        <Button
          type="submit"
          disabled={pending || !captcha.ready}
          className="col-span-6"
        >
          {captcha.label("Terminar mi registro")}
        </Button>
      </Section>
    </form>
  );
}

function Section({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="focus-card flex min-h-[62svh] flex-col justify-center gap-4 rounded-lg border-2 border-navy bg-paper p-5 shadow-hard min-[560px]:p-7">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-7.5 flex-none mr-0.5 mb-0.5 items-center justify-center rounded-full border-2 border-navy bg-celeste text-small font-bold text-navy shadow-[2px_2px_0_var(--color-navy)]"
        >
          {number}
        </span>
        <h2 className="text-xl font-bold text-navy">{title}</h2>
      </div>
      <div className="grid grid-cols-6 gap-4">{children}</div>
    </section>
  );
}
