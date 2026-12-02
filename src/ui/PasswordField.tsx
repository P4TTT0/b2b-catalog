"use client";

import { useState, type ComponentProps } from "react";

import { TextField } from "./TextField";

// A TextField with a button that shows or hides what is typed.
export function PasswordField(
  props: Omit<ComponentProps<typeof TextField>, "type" | "adornment">,
) {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      adornment={
        <button
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          type="button"
          onClick={() => setVisible((shown) => !shown)}
          className="rounded-sm bg-surface px-3 text-small font-bold text-navy focus-visible:outline-2 focus-visible:outline-blue"
        >
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      }
    />
  );
}
