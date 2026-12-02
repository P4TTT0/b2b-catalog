"use client";

import { useState, type ReactNode } from "react";

import { ActionHint, ActionHintProvider } from "./ActionHint";

// An info icon next to a label or a title, with the explanation in the same hint the admin actions use. Where the page
// has no provider (the public forms) it brings its own. Hover and focus open it, a tap too, Escape closes it.
// Hints live here and never as text under a field: see docs/BRAND.md.
export function HelpTip({
  label,
  icon = "?",
  side,
  children,
}: {
  label: string;
  // Replaces the question mark, such as a lock for a field that is changed elsewhere.
  icon?: ReactNode;
  side?: "top" | "right";
  children: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <ActionHintProvider>
      <ActionHint
        lines={[children]}
        side={side}
        open={open}
        onOpenChange={setOpen}
      >
        <button
          type="button"
          aria-label={label}
          // iOS Safari does not focus a button on tap, so a tap must open it too.
          onClick={() => setOpen(true)}
          // The pseudo-element grows the touch target to 44px while the circle stays 22px.
          className="relative flex size-5.5 cursor-help items-center justify-center rounded-full border-2 border-navy bg-white text-small font-bold text-navy after:absolute after:-inset-2.75 after:content-[''] focus-ring"
        >
          {icon}
        </button>
      </ActionHint>
    </ActionHintProvider>
  );
}
