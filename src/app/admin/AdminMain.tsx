import type { ReactNode } from "react";

// The page container inside the admin shell; the loading skeletons use it too so the content lands in the same place.
export function AdminMain({
  children,
  busy,
}: {
  children: ReactNode;
  busy?: boolean;
}) {
  return (
    <main
      aria-busy={busy}
      className="w-full px-4 pt-6 sm:px-8 lg:px-14 lg:pt-10"
    >
      {children}
    </main>
  );
}
