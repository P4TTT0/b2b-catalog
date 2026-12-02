"use client";

import { useEffect } from "react";

// A full page load, not a client navigation: on a client navigation Next.js keeps the layout it already has, and a
// tab opened as a guest would keep showing "Ingresá" in the header after signing in elsewhere. Replace, so Back does
// not return here.
export function FullPageRedirect({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return null;
}
