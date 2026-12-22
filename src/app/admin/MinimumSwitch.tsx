"use client";

import { useState, useTransition } from "react";

import { showResult } from "@/ui/ResultToast";

import { setMinimumRequired } from "./actions";

const FAILED = "No pudimos guardar el cambio. Probá de nuevo en unos minutos.";

// "Monto mínimo requerido": whether this client must reach the site's minimum order to send one. The switch shows
// the choice at once and goes back if the save fails. `showLabel` is off where a column header already says it.
export function MinimumSwitch({
  clientId,
  clientName,
  required,
  showLabel = true,
}: {
  clientId: string;
  clientName: string;
  required: boolean;
  showLabel?: boolean;
}) {
  const [checked, setChecked] = useState(required);
  const [pending, startTransition] = useTransition();

  // A saved change reaches the page as a new prop.
  const [seen, setSeen] = useState(required);
  if (seen !== required) {
    setSeen(required);
    setChecked(required);
  }

  function toggle() {
    const next = !checked;
    setChecked(next);
    startTransition(async () => {
      try {
        const result = await setMinimumRequired(clientId, next);
        if (!result.ok) setChecked(!next);
        showResult(result);
      } catch {
        setChecked(!next);
        showResult({ ok: false, message: FAILED });
      }
    });
  }

  return (
    <button
      type="button"
      role="switch"
      aria-label={`Monto mínimo requerido para ${clientName}`}
      aria-checked={checked}
      disabled={pending}
      onClick={toggle}
      className="flex min-h-11 items-center gap-3 rounded-md font-bold text-navy focus-ring disabled:opacity-60"
    >
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 flex-none items-center rounded-full border-2 px-0.5 transition-colors duration-150 motion-reduce:transition-none ${
          checked ? "justify-end bg-navy" : "bg-white"
        }`}
      >
        <span
          className={`size-4.5 rounded-full ${checked ? "bg-white" : "bg-navy"}`}
        />
      </span>
      {showLabel && "Monto mínimo requerido"}
    </button>
  );
}
