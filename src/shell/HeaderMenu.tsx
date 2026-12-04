"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { useDisclosure } from "./useDisclosure";

const CLOSE_DELAY_MS = 150;

// A header disclosure (Categorías, the account), not an ARIA menu: one button shows and hides a full-width panel.
// The mouse opens it on hover; the button toggles it only from the keyboard. Leaving closes it after a short delay, so
// the pointer can cross the bar between the button and the panel. Hover leaves one panel open at a time; from the
// keyboard, focus moving to the other button closes this one (useDisclosure).
// The panel hangs from the header sheet (the nearest positioned box, see Header), not from the button: docked it spans
// the page, floating it takes the sheet's width and joins it into one piece (data-panel-open squares the sheet's
// bottom corners).
export function HeaderMenu({
  label,
  className = "",
  buttonClassName,
  children,
}: {
  label: ReactNode;
  className?: string;
  buttonClassName: string;
  children: (menu: { open: boolean; close: () => void }) => ReactNode;
}) {
  const { open, setOpen, root, button } = useDisclosure();
  const panelId = useId();
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(closing.current), []);

  return (
    <div
      ref={root}
      data-panel-open={open || undefined}
      className={className}
      onMouseEnter={() => {
        clearTimeout(closing.current);
        setOpen(true);
      }}
      onMouseLeave={() => {
        closing.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        // detail is 0 for clicks fired by Enter or Space.
        onClick={(event) => event.detail === 0 && setOpen(!open)}
        className={`flex h-10 items-center gap-1.5 rounded-sm text-base font-bold transition-colors duration-150 hover:text-blue aria-expanded:text-blue focus-ring ${buttonClassName}`}
      >
        {label}
        <ChevronDown
          aria-hidden="true"
          className={`size-4 flex-none transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        // Over the sheet's bottom border, with a divider in its place. Capped at the viewport, so its content can scroll.
        // It unrolls from the header when it opens and rolls back up when it closes, kept on screen by the discrete
        // display transition; the clip leaves room for the shadow.
        className="absolute inset-x-0 top-full z-20 flex max-h-[calc(100dvh-6rem)] flex-col gap-4 border-t-2 border-b-2 border-t-divider bg-paper px-(--page-gutter) pt-5 pb-6 shadow-panel group-data-floating:-inset-x-0.5 group-data-floating:rounded-b-md group-data-floating:border-x-2 group-data-floating:px-6 group-data-floating:shadow-hard-sm [clip-path:inset(0_-2rem_-2rem_-2rem)] transition-[clip-path,display] transition-discrete duration-200 ease-out starting:[clip-path:inset(0_-2rem_100%_-2rem)] [&[hidden]]:[clip-path:inset(0_-2rem_100%_-2rem)] motion-reduce:transition-none"
      >
        {children({ open, close: () => setOpen(false) })}
      </div>
    </div>
  );
}

// The panel's first row: what it holds on the left, its way out (a link, Salir) on the right.
export function PanelHeading({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="min-w-0 truncate text-small font-bold tracking-wider text-muted uppercase">
        {title}
      </span>
      {children}
    </div>
  );
}
