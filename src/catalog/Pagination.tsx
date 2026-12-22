import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ComponentType, ReactNode } from "react";

import { formatWholeNumber } from "./price";

// What a page link gets; each caller decides how it navigates (the catalog keeps its results on screen meanwhile).
export type PageLinkProps = {
  page: number;
  className: string;
  "aria-label": string;
  "aria-current"?: "page";
  children: ReactNode;
};

// "1–25 de 120": the range a page shows, for the footer of a list. Empty when there is nothing to range over.
export function pageSummary(
  page: number,
  pageSize: number,
  shown: number,
  total: number,
) {
  if (shown === 0) return "";
  const first = (page - 1) * pageSize + 1;
  return `${formatWholeNumber(first)}–${formatWholeNumber(first + shown - 1)} de ${formatWholeNumber(total)}`;
}

// The look of a page number: a 44 px square, navy when it is the current one.
export const pageButtonClass = (current: boolean) =>
  `flex size-11 items-center justify-center rounded-md border-2 font-bold transition-colors focus-ring ${
    current
      ? "bg-navy text-white"
      : "bg-white text-navy hover:border-blue hover:text-blue"
  }`;

// Page links with the first, the last and the current page.
export function Pagination({
  page,
  pages,
  PageLink,
}: {
  page: number;
  pages: number;
  PageLink: ComponentType<PageLinkProps>;
}) {
  return (
    // On a phone the numbers take their own row: with the steps beside them they would not fit.
    <nav
      aria-label="Páginas"
      className="flex flex-wrap items-center justify-center gap-2"
    >
      <PageStep
        page={page > 1 ? page - 1 : undefined}
        label="Anterior"
        PageLink={PageLink}
      >
        <ChevronLeft className="size-5" />
      </PageStep>
      <ul className="order-first flex w-full flex-wrap items-center justify-center gap-1 sm:order-none sm:w-auto sm:gap-2">
        {pageLinks(page, pages).map((link, index) =>
          link === "gap" ? (
            <li
              key={`gap-${index}`}
              aria-hidden="true"
              className="w-6 text-center font-bold text-muted"
            >
              …
            </li>
          ) : (
            <li key={link}>
              <PageLink
                page={link}
                aria-current={link === page ? "page" : undefined}
                aria-label={`Página ${link}`}
                className={pageButtonClass(link === page)}
              >
                {link}
              </PageLink>
            </li>
          ),
        )}
      </ul>
      <PageStep
        page={page < pages ? page + 1 : undefined}
        label="Siguiente"
        PageLink={PageLink}
      >
        <ChevronRight className="size-5" />
      </PageStep>
    </nav>
  );
}

// The first, the last, the current page and one on each side, with a gap for each jump.
// A gap never hides a single page: showing it costs little room and saves a jump.
function pageLinks(page: number, pages: number): (number | "gap")[] {
  const all = Array.from({ length: pages }, (_, index) => index + 1);
  if (pages <= 5) return all;

  const links: (number | "gap")[] = [];
  let previous = 0;
  for (const number of all) {
    const shown =
      number === 1 || number === pages || Math.abs(number - page) <= 1;
    if (!shown) continue;
    if (number - previous === 2) links.push(number - 1);
    else if (number - previous > 2) links.push("gap");
    links.push(number);
    previous = number;
  }
  return links;
}

// At the first or last page the step stays in place, dimmed, so the row does not shift.
function PageStep({
  page,
  label,
  PageLink,
  children,
}: {
  page?: number;
  label: string;
  PageLink: ComponentType<PageLinkProps>;
  children: ReactNode;
}) {
  const classes =
    "flex size-11 items-center justify-center rounded-md border-2 focus-ring";
  return page ? (
    <PageLink
      page={page}
      aria-label={label}
      className={`${classes} bg-white text-navy transition-colors hover:border-blue hover:text-blue`}
    >
      {children}
    </PageLink>
  ) : (
    <span
      aria-hidden="true"
      className={`${classes} border-line bg-agotado-bg text-line`}
    >
      {children}
    </span>
  );
}
