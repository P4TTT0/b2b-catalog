"use client";

import { Menu, X } from "lucide-react";
import { Suspense, useId, useRef, useState } from "react";

import type { Viewer } from "@/auth/viewer";
import type { Category } from "@/catalog/categories";
import { MobileAccount, MobileAccountSkeleton } from "./Account";
import { ShellNav } from "./ShellNav";

// A popover gives light dismiss (Escape, a tap outside) and a button that toggles it, with no script. It is not modal:
// the header and its button stay usable.
export function MobileMenu({
  categories,
  viewer,
}: {
  categories: Promise<Category[]>;
  viewer: Promise<Viewer>;
}) {
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => panel.current?.hidePopover();

  return (
    <>
      <button
        type="button"
        popoverTarget={panelId}
        aria-label={open ? "Cerrar menú" : "Abrir menú"}
        className={`relative flex size-11 flex-none items-center justify-center rounded-md border-2 text-navy transition-[background-color,scale] duration-150 active:scale-90 lg:hidden max-lg:group-has-[[data-search-open]]/row:hidden ${
          open ? "bg-cream" : "hover:bg-surface"
        }`}
      >
        <Menu
          aria-hidden="true"
          className={`absolute size-5 transition-[opacity,rotate] duration-200 motion-reduce:rotate-0 ${
            open ? "-rotate-90 opacity-0" : ""
          }`}
        />
        <X
          aria-hidden="true"
          className={`absolute size-5 transition-[opacity,rotate] duration-200 motion-reduce:rotate-0 ${
            open ? "" : "rotate-90 opacity-0"
          }`}
        />
        {/* Bends the header's border up to the button. Its center sits on that border: from the button's padding box, the gap
            between button and bar bottom ((bar - button) / 2), the border's 2 px and the button's own border, minus half its size.
            The panel, in the same color, covers its lower half. */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-[calc(100%+(var(--mobile-header-height)-2px-2.75rem)/2-4px+var(--notice-height,0px))] left-1/2 z-10 size-3.5 -translate-x-1/2 rotate-45 border-t-2 border-l-2 bg-cream transition-[scale,opacity] ${
            open
              ? "scale-100 opacity-100 delay-60 duration-220 ease-out"
              : "scale-50 opacity-0 duration-160 ease-in"
          } motion-reduce:transition-none`}
        />
      </button>
      {/* A fixed clip box at the header's bottom edge (--mobile-header-height plus the account strip, see NoticeStrip):
          the panel slides out from behind the header and back. The clip-path, not overflow, hides the panel while it is
          behind the header and leaves room below for its shadow. bottom-auto overrides the popover's default inset, so the
          box ends at the panel and a tap on the dimmed page reaches the backdrop. The box stays displayed while it leaves
          (transition-discrete) so the close animation plays. The backdrop only tints below the header, so the button
          stays visible. */}
      <div
        ref={panel}
        id={panelId}
        popover="auto"
        onToggle={(event) => setOpen(event.newState === "open")}
        className={`group/menu fixed inset-x-0 top-[calc(var(--mobile-header-height)+var(--notice-height,0px))] bottom-auto m-0 h-auto max-h-none w-full max-w-none border-0 bg-transparent p-0 [clip-path:inset(0_0_-2rem_0)] transition-[display,overlay] transition-discrete duration-240 backdrop:bg-[linear-gradient(transparent_calc(var(--mobile-header-height)+var(--notice-height,0px)),color-mix(in_oklab,var(--color-navy)_55%,transparent)_calc(var(--mobile-header-height)+var(--notice-height,0px)))] backdrop:opacity-0 backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-240 open:backdrop:opacity-100 starting:open:backdrop:opacity-0 lg:hidden`}
      >
        <div className="max-h-[calc(100dvh-var(--mobile-header-height)-var(--notice-height,0px))] -translate-y-[105%] overflow-y-auto border-b-2 bg-cream shadow-panel transition-[translate] duration-220 ease-in group-open/menu:translate-y-0 group-open/menu:duration-380 group-open/menu:ease-[cubic-bezier(0.22,1,0.36,1)] starting:group-open/menu:-translate-y-[105%] motion-reduce:translate-y-0 motion-reduce:transition-none">
          {/* The account first, then the categories. */}
          <div className="flex flex-col gap-5 px-4 pt-3.5 pb-4.5">
            <Suspense fallback={<MobileAccountSkeleton />}>
              <MobileAccount viewer={viewer} onNavigate={close} />
            </Suspense>
            <ShellNav categories={categories} onNavigate={close} />
          </div>
        </div>
      </div>
    </>
  );
}
