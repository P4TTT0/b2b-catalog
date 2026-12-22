import { Suspense, type ReactNode } from "react";

import { getViewer } from "@/auth/viewer";
import { getCart } from "@/orders/cart";
import { CartView, CartViewSkeleton } from "@/orders/CartView";
import { OrderHeading } from "@/orders/OrderHeading";
import { getSiteSettings } from "@/settings/siteSettings";
import { LogInLink } from "@/shell/LogInLink";
import { buttonClasses } from "@/ui/Button";

// Not async: the session is read inside the boundary, so the shell still prerenders and shows while the cart loads.
export default function OrderPage() {
  return (
    <main className="page-width flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
      <Suspense
        fallback={
          <>
            <OrderHeading />
            <CartViewSkeleton />
          </>
        }
      >
        <Order />
      </Suspense>
    </main>
  );
}

// Only an approved client has a cart; everyone else learns why, and a guest gets the way in.
async function Order() {
  const viewer = await getViewer();
  if (viewer.kind === "guest") {
    return (
      <Notice text="Ingresá con tu cuenta de cliente para armar tu pedido.">
        <LogInLink className={buttonClasses("primary")}>
          Ingresá o registrate
        </LogInLink>
      </Notice>
    );
  }
  if (viewer.kind === "admin") {
    return (
      <Notice text="Los pedidos los arman los clientes desde su cuenta." />
    );
  }
  if (viewer.client?.status !== "approved") {
    return (
      <Notice text="Vas a poder armar tu pedido cuando tu cuenta esté aprobada." />
    );
  }
  const [lines, settings] = await Promise.all([getCart(), getSiteSettings()]);
  // 0 when the admin does not require the minimum from this client.
  const minOrderNet = viewer.client.minimumRequired ? settings.minOrderNet : 0;
  return <CartView lines={lines} minOrderNet={minOrderNet} />;
}

function Notice({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <>
      <OrderHeading />
      <section className="flex flex-col items-start gap-4 rounded-lg border-2 bg-paper p-6 lg:p-8">
        <p className="text-lg">{text}</p>
        {children}
      </section>
    </>
  );
}
