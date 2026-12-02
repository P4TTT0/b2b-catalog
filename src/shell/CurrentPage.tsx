"use client";

import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

type Render = (current: boolean) => ReactNode;

// The pathname is runtime data on dynamic routes. Reading it inside its own boundary lets the rest of
// the shell prerender on every route; until it resolves, the link renders as not current.
export function CurrentPage({
  href,
  children,
}: {
  href: string;
  children: Render;
}) {
  return (
    <Suspense fallback={children(false)}>
      <ReadPathname href={href}>{children}</ReadPathname>
    </Suspense>
  );
}

function ReadPathname({ href, children }: { href: string; children: Render }) {
  return children(usePathname() === href);
}
