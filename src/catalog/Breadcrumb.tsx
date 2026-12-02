import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

// Starts at Inicio and ends at the current page, which is not a link.
export function Breadcrumb({
  links,
  current,
}: {
  links: { href: string; label: string }[];
  current: string;
}) {
  return (
    <nav aria-label="Ubicación">
      <ol className="flex flex-wrap items-center gap-1.5 text-small text-muted">
        {[{ href: "/", label: "Inicio" }, ...links].map(({ href, label }) => (
          <Fragment key={href}>
            <li>
              {/* The padding enlarges the touch target without moving the row. */}
              <Link
                href={href}
                className="-my-3 inline-block py-3 transition-colors hover:text-blue"
              >
                {label}
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="size-3.5" />
            </li>
          </Fragment>
        ))}
        <li aria-current="page" className="font-bold text-ink">
          {current}
        </li>
      </ol>
    </nav>
  );
}
