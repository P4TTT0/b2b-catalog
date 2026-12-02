"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";

type Side = "login" | "signup";

const tabs: { side: Side; label: string }[] = [
  { side: "login", label: "Ya soy cliente" },
  { side: "signup", label: "Soy nuevo" },
];

// The /ingresar panel. From lg both halves sit side by side; below lg two folder tabs on top of the panel show one at
// a time, the login first, so a client reaches it without the sign-up and a new one finds the sign-up without
// scrolling. The selected tab has no bottom border and covers the panel's top one, so tab and form read as one sheet;
// it is also taller and carries the celeste top bar of the desktop focus look.
// The halves slide in only after the first switch, so the page does not animate on load.
// Keyboard follows the ARIA tabs pattern: only the selected tab is in the tab order, and the arrows move between them.
export function AccessPanel({ children }: { children: ReactNode }) {
  const [side, setSide] = useState<Side>("login");
  const [switched, setSwitched] = useState(false);

  const select = (next: Side) => {
    setSide(next);
    setSwitched(true);
  };

  // With two tabs, either arrow goes to the other one.
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    let next: Side;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight":
        next = side === "login" ? "signup" : "login";
        break;
      case "Home":
        next = tabs[0].side;
        break;
      case "End":
        next = tabs[tabs.length - 1].side;
        break;
      default:
        return;
    }
    event.preventDefault();
    select(next);
    document.getElementById(`access-${next}-tab`)?.focus();
  };

  return (
    <div className="mx-auto max-w-[1040px]">
      <div
        role="tablist"
        aria-label="Ingresá o registrate"
        className="relative z-10 -mb-0.5 flex items-end gap-1 lg:hidden"
      >
        {tabs.map((tab) => {
          const selected = tab.side === side;
          return (
            <button
              key={tab.side}
              id={`access-${tab.side}-tab`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`access-${tab.side}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(tab.side)}
              onKeyDown={onKeyDown}
              className={`rounded-t-md border-2 px-5 font-bold transition-[color,background-color,height] focus-ring ${
                selected
                  ? "h-12 border-b-0 bg-surface pb-0.5 text-navy shadow-[inset_0_5px_0_var(--color-celeste)]"
                  : "h-10 border-b-navy bg-dimmed text-muted hover:text-navy"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {/* Rows: heading, text, fields, spacer, button. Each half is a subgrid over them. */}
      <div
        data-side={side}
        data-switched={switched || undefined}
        className="access-panel grid overflow-hidden rounded-lg max-lg:rounded-tl-none border-2 bg-white shadow-hard max-lg:data-[side=login]:[&_.access-side-signup]:hidden max-lg:data-[side=signup]:[&_.access-side-login]:hidden lg:grid-cols-2 lg:grid-rows-[auto_auto_auto_1fr_auto]"
      >
        {children}
      </div>
    </div>
  );
}
