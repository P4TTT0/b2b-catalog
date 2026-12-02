import Link from "next/link";
import { Suspense } from "react";

import { ContactLink } from "@/ui/ContactLink";
import { buttonClasses } from "@/ui/Button";

type Props = PageProps<"/registro/confirmado">;

// Not async: the URL is read inside the boundary, so the shell still prerenders.
export default function ConfirmedPage({ searchParams }: Props) {
  return (
    <main className="page-width flex flex-col items-start gap-4 pt-10">
      <Suspense fallback={null}>
        <Message searchParams={searchParams} />
      </Suspense>
      <Link href="/" className={buttonClasses("primary")}>
        Volvé al inicio
      </Link>
    </main>
  );
}

async function Message({ searchParams }: Pick<Props, "searchParams">) {
  const { error } = await searchParams;

  if (error === "failed") {
    return (
      <>
        <h1 className="text-hero text-navy">
          No pudimos completar tu registro.
        </h1>
        <p>
          <RegisterLink /> y, si el problema sigue, comunicate con nosotros a{" "}
          <ContactLink />.
        </p>
      </>
    );
  }

  if (error) {
    return (
      <>
        <h1 className="text-hero text-navy">Este link ya no sirve.</h1>
        <p>
          Venció, ya se usó o pediste uno más nuevo. Buscá el último email que
          te enviamos. <RegisterLink /> si necesitás uno nuevo.
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-hero text-navy">¡Registro completo!</h1>
      <p>
        Tu cuenta está en revisión. Te avisamos cuando esté aprobada y puedas
        ver los precios.
      </p>
    </>
  );
}

function RegisterLink() {
  return (
    <Link className="font-bold underline" href="/ingresar">
      Volvé a registrarte
    </Link>
  );
}
