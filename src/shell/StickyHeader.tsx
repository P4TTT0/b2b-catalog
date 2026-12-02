"use client";

import { useEffect, useState, type ReactNode } from "react";

// At the top of the page the header spans the full width; once the page scrolls it lifts into a floating sheet from lg up.
// data-floating drives the styles of both states (see Header).
export function StickyHeader({ children }: { children: ReactNode }) {
  const [floating, setFloating] = useState(false);

  useEffect(() => {
    const update = () => setFloating(window.scrollY > 0);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header
      data-floating={floating || undefined}
      className="group sticky top-0 z-30 transition-[padding] duration-300 ease-out lg:data-floating:px-(--page-gutter) lg:data-floating:pt-3"
    >
      {children}
    </header>
  );
}
