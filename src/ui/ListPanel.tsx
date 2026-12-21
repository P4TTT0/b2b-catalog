import type { ReactNode } from "react";

// The frame every list of the site shares (orders, clients, the admin catalog): a white card with a hard shadow.
// Top to bottom: a surface band with the title (and its count), then the filters that belong to the list; the body;
// and a footer with the range shown and the pages. overflow-clip rounds the bands' corners like overflow-hidden, but
// without making the panel a scroll container, so what sticks inside it (the catalog's selection bar) sticks to the
// page.
export function ListPanel({
  id,
  title,
  count,
  aside,
  filters,
  summary,
  pagination,
  bodyClassName = "",
  joinsTabs = false,
  children,
}: {
  id: string;
  title: string;
  count?: string;
  // Meta or actions on the right of the title.
  aside?: ReactNode;
  // The controls that narrow the list, in the band under the title.
  filters?: ReactNode;
  summary?: string;
  pagination?: ReactNode;
  bodyClassName?: string;
  // Sits right under folder tabs: the top-left corner is square, so the first tab opens into the panel.
  joinsTabs?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`scroll-mt-20 overflow-clip rounded-lg border-2 bg-white shadow-hard lg:scroll-mt-6 ${
        joinsTabs ? "rounded-tl-none" : ""
      }`}
    >
      <div className="flex flex-col gap-3 border-b-2 bg-surface px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={id} className="text-2xl font-bold text-navy">
            {title}
            {count && (
              <>
                {" "}
                <span className="text-base font-normal text-muted">
                  ({count})
                </span>
              </>
            )}
          </h2>
          {aside}
        </div>
        {filters}
      </div>
      <div className={bodyClassName}>{children}</div>
      {(summary || pagination) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 bg-surface px-4 py-3 sm:px-6">
          {summary && (
            <p className="text-small text-muted tabular-nums">{summary}</p>
          )}
          {pagination && <div className="ml-auto">{pagination}</div>}
        </div>
      )}
    </section>
  );
}
