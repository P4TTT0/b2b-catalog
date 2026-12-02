import Link from "next/link";
import { Suspense } from "react";

import { buttonClasses } from "@/ui/Button";
import { ContactLink } from "@/ui/ContactLink";

import { ResetForm } from "./ResetForm";

type Props = PageProps<"/auth/restablecer">;

// The password changes on submit, not on opening the link: mail scanners open links and would use up the token.
// Not async: the URL is read inside the boundary, so the shell still prerenders.
export default function ResetPage({ searchParams }: Props) {
  return (
    <main className="page-width my-auto pt-24">
      <section className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-lg border-2 bg-white p-6 shadow-hard sm:p-8">
        <Suspense fallback={null}>
          <Content searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

async function Content({ searchParams }: Pick<Props, "searchParams">) {
  const { token_hash: tokenHash, error } = await searchParams;

  if (error === "failed") {
    return (
      <>
        <h1 className="text-section text-navy">
          No pudimos cambiar tu contraseña.
        </h1>
        <p>
          Pedí un enlace nuevo y, si el problema sigue, comunicate con nosotros
          a <ContactLink />.
        </p>
        <RequestLink />
      </>
    );
  }

  if (typeof tokenHash !== "string" || !tokenHash) {
    return (
      <>
        <h1 className="text-section text-navy">Este enlace ya no sirve.</h1>
        <p>Venció, ya se usó o pediste uno más nuevo. Pedí uno nuevo.</p>
        <RequestLink />
      </>
    );
  }

  return (
    <>
      <h1 className="text-section text-navy">Elegí tu nueva contraseña</h1>
      <ResetForm tokenHash={tokenHash} />
    </>
  );
}

function RequestLink() {
  return (
    <Link href="/recuperar" className={buttonClasses("primary")}>
      Pedir un enlace nuevo
    </Link>
  );
}
