"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";

const LOGIN = "/ingresar";

type Props = Omit<ComponentProps<typeof Link>, "href">;

// A link to the login that brings the client back to the page they are on. The URL is runtime data,
// so it is read in its own boundary; until it resolves, the link goes to the bare login.
export function LogInLink(props: Props) {
  return (
    <Suspense fallback={<Link {...props} href={LOGIN} />}>
      <LinkWithNext {...props} />
    </Suspense>
  );
}

function LinkWithNext(props: Props) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  // On the login itself, nesting would send them back to it.
  const href =
    pathname === LOGIN
      ? LOGIN
      : `${LOGIN}?next=${encodeURIComponent(pathname + (search && `?${search}`))}`;
  return <Link {...props} href={href} />;
}
