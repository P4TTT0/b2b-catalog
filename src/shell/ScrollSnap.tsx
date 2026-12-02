"use client";

import { useLayoutEffect } from "react";

// Turns on page snapping (see globals.css) while the page that renders it is shown.
// An attribute on the page itself would not do: Next.js keeps visited routes in the DOM, hidden,
// so a page left behind would keep snapping the next one.
// A layout effect: it turns off before Next.js scrolls the new page to the top, or the snapping would pull that scroll back down.
export function ScrollSnap() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.scrollSnap = "";
    return () => {
      delete html.dataset.scrollSnap;
    };
  }, []);
  return null;
}
