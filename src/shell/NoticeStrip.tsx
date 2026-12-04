"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Publishes its height as --notice-height on <html>: the scroll padding adds it to the header's, so snapped
// sections, anchors and focused elements stay clear of the header with the strip. It wraps on narrow screens, hence the observer.
export function NoticeStrip({ children }: { children: ReactNode }) {
  const strip = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const element = strip.current!;
    const root = document.documentElement;
    const publish = () =>
      root.style.setProperty("--notice-height", `${element.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--notice-height");
    };
  }, []);

  return (
    <p
      ref={strip}
      role="status"
      className="border-t-2 bg-celeste px-(--page-gutter) py-2.5 text-center text-small text-navy transition-[border-radius] delay-200 duration-0 group-has-[[data-categories-open]]:delay-0 lg:group-data-floating:rounded-b-[10px] lg:group-data-floating:group-has-[[data-categories-open]]:rounded-b-none"
    >
      {children}
    </p>
  );
}
