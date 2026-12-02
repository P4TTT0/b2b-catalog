import type { ReactNode } from "react";

// One half of the /ingresar panel. It spans the panel's five rows (heading, text, fields, spacer, button)
// through a subgrid, so both halves line up. The focus styles live in globals.css (.access-*).
export function AccessSide({
  side,
  children,
}: {
  side: "login" | "signup";
  children: ReactNode;
}) {
  const signup = side === "signup";
  return (
    <section
      id={`access-${side}`}
      role="tabpanel"
      aria-labelledby={`access-${side}-tab`}
      className={`access-side access-side-${side} relative grid row-span-5 grid-rows-subgrid gap-y-4 p-6 sm:p-8 lg:p-10 ${
        signup
          ? "border-dashed border-line lg:col-start-2 lg:row-start-1 lg:border-l-2"
          : ""
      }`}
    >
      {signup && (
        // Centered on the divider. Below lg the halves are tabs, one at a time, so there is no divider.
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-0 z-10 hidden size-12 -translate-1/2 items-center justify-center rounded-full border-2 bg-white font-bold text-navy lg:flex"
        >
          o
        </span>
      )}
      {children}
    </section>
  );
}
