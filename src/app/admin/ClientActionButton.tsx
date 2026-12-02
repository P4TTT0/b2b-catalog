"use client";

import { useTransition, type ComponentProps } from "react";

import { Button } from "@/ui/Button";
import { showResult } from "@/ui/ResultToast";

import { approveClient, blockClient, unblockClient } from "./actions";

const FAILED = "No pudimos guardar el cambio. Probá de nuevo en unos minutos.";

const actions = {
  approve: approveClient,
  block: blockClient,
  unblock: unblockClient,
};

// Extra props and the ref reach the <button>, so a Radix trigger (ActionHint) can wrap it with asChild.
export function ClientActionButton({
  clientId,
  action,
  variant,
  onClick,
  ...props
}: {
  clientId: string;
  action: keyof typeof actions;
  variant: "primary" | "secondary";
} & Omit<ComponentProps<"button">, "disabled">) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      {...props}
      variant={variant}
      disabled={pending}
      onClick={(event) => {
        // The trigger's own handler closes the hint.
        onClick?.(event);
        startTransition(async () => {
          try {
            showResult(await actions[action](clientId));
          } catch {
            // The request itself failed (network): the action never returned a result.
            showResult({ ok: false, message: FAILED });
          }
        });
      }}
    />
  );
}
