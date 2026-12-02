import type { ReactNode } from "react";

// Sections are told apart by a dashed rule and a small heading.
export function FilterSection({
  title,
  className = "",
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`flex flex-col gap-2 border-t-2 border-dashed border-divider pt-4 ${className}`}
    >
      <h3 className="text-small font-bold tracking-wide text-muted uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}
