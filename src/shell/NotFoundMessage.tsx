import Link from "next/link";

import { buttonClasses } from "@/ui/Button";

// The 404 message, without chrome: each not-found page decides whether it brings the store's header and footer.
export function NotFoundMessage() {
  return (
    <main className="page-width flex flex-col items-start gap-4 pt-10">
      <h1 className="text-hero text-navy">No encontramos esta página.</h1>
      <p>Puede que el enlace esté mal o que la página ya no exista.</p>
      <Link href="/" className={buttonClasses("primary")}>
        Volvé al inicio
      </Link>
    </main>
  );
}
