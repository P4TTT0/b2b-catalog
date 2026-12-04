"use client";

import { useActionState, useState, type ReactNode } from "react";

import type { SiteSettings } from "@/settings/siteSettings";
import { Button } from "@/ui/Button";
import { HelpTip } from "@/ui/HelpTip";
import { ResultToaster, showResult } from "@/ui/ResultToast";
import { TextField } from "@/ui/TextField";

import { saveSiteSettings, type SettingsResult } from "./actions";
import { AmountField } from "./AmountField";

type Values = {
  email: string;
  phone: string;
  instagram: string;
  minOrderNet: string;
};

// Trimmed, so a stray space is not a change, and the amount as plain digits.
const normalize = (values: Values): Values => ({
  email: values.email.trim(),
  phone: values.phone.trim(),
  instagram: values.instagram.trim(),
  minOrderNet: values.minOrderNet,
});

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 p-5 md:p-6">
      <h2 className="text-small font-bold tracking-wider text-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Form({ settings }: { settings: SiteSettings }) {
  const [values, setValues] = useState<Values>({
    email: settings.email,
    phone: settings.phone,
    instagram: settings.instagram ?? "",
    minOrderNet: String(Math.round(settings.minOrderNet)),
  });
  const current = normalize(values);
  // The last saved values: the button stays off until the form differs from them.
  const [saved, setSaved] = useState(current);
  const [state, action, pending] = useActionState(
    async (_previous: SettingsResult | null, formData: FormData) => {
      const result = await saveSiteSettings(formData);
      showResult(result);
      if (result.ok) {
        setSaved(current);
      }
      return result;
    },
    null,
  );
  const errors = state?.errors ?? {};
  const dirty =
    current.email !== saved.email ||
    current.phone !== saved.phone ||
    current.instagram !== saved.instagram ||
    current.minOrderNet !== saved.minOrderNet;

  return (
    <form
      action={action}
      className="overflow-hidden rounded-lg border-2 bg-white shadow-hard"
    >
      <div className="grid divide-y-2 divide-divider md:grid-cols-2 md:divide-x-2 md:divide-y-0">
        <Block title="Contacto">
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="off"
            value={values.email}
            onChange={(event) =>
              setValues({ ...values, email: event.target.value })
            }
            error={errors.email}
            help={
              <HelpTip label="Para qué sirve el email">
                Es el email que ven los clientes para escribirle a la
                distribuidora.
              </HelpTip>
            }
          />
          <TextField
            label="Teléfono"
            name="phone"
            type="tel"
            autoComplete="off"
            value={values.phone}
            onChange={(event) =>
              setValues({ ...values, phone: event.target.value })
            }
            error={errors.phone}
            help={
              <HelpTip label="Para qué sirve el teléfono">
                Es el celular que figura en la nota del pedido, junto al email,
                y el WhatsApp del pie de página.
              </HelpTip>
            }
          />
          <TextField
            label="Usuario de Instagram"
            name="instagram"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="lionel.distribuidora"
            value={values.instagram}
            onChange={(event) =>
              setValues({ ...values, instagram: event.target.value })
            }
            error={errors.instagram}
            help={
              <HelpTip label="Cómo cargar el usuario">
                Solo el usuario, sin @ ni link. Si lo dejás vacío, el sitio no
                muestra Instagram.
              </HelpTip>
            }
          />
        </Block>
        <Block title="Pedidos">
          <AmountField
            label="Monto mínimo sin IVA"
            name="minOrderNet"
            digits={values.minOrderNet}
            onChange={(minOrderNet) => setValues({ ...values, minOrderNet })}
            error={errors.minOrderNet}
            help={
              <HelpTip label="Cómo se usa el monto mínimo">
                Se compara con el total del pedido sin IVA.
              </HelpTip>
            }
          />
        </Block>
      </div>
      <div className="flex border-t-2 bg-surface px-5 py-4 md:justify-end md:px-6">
        <Button
          type="submit"
          disabled={pending || !dirty}
          className="w-full md:w-auto md:px-8"
        >
          {pending ? "Guardando…" : "Guardá los cambios"}
        </Button>
      </div>
    </form>
  );
}

export function SettingsForm({ settings }: { settings: SiteSettings }) {
  return (
    <>
      <ResultToaster />
      <Form settings={settings} />
    </>
  );
}
