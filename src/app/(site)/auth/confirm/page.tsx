import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ScrollSnap } from "@/shell/ScrollSnap";

import { ConfirmForm } from "./ConfirmForm";
import { REDIRECTS } from "./redirects";

type Props = PageProps<"/auth/confirm">;

// Confirming takes a submit, not just opening the link: mail scanners open links and would use up the token.
// Not async: the URL is read inside the boundary, so the shell still prerenders.
export default function ConfirmPage({ searchParams }: Props) {
  return (
    // No bottom padding of its own: SiteShell already leaves pb-24 above the footer.
    <main className="page-width pt-10">
      <ScrollSnap />
      <div className="mx-auto flex w-full max-w-170 flex-col gap-6">
        {/* First snap stop, the top of the page: the margin puts it above 0, so it clamps there. */}
        <div className="flex snap-start snap-always scroll-mt-10 flex-col gap-2">
          <h1 className="text-section text-navy">Completá tus datos</h1>
          <p className="text-muted">
            Con estos datos revisamos tu cuenta para habilitarte como cliente y
            que puedas hacer tus pedidos. ¡Gracias por elegirnos!
          </p>
        </div>
        <Suspense fallback={null}>
          <TokenForm searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function TokenForm({ searchParams }: Pick<Props, "searchParams">) {
  const { token_hash: tokenHash } = await searchParams;
  if (typeof tokenHash !== "string" || !tokenHash) {
    redirect(REDIRECTS.expired);
  }

  return <ConfirmForm tokenHash={tokenHash} />;
}
