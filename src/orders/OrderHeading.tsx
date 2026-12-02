import { ShoppingCart } from "lucide-react";
import type { ReactNode } from "react";

export const ORDER_HEADING_ID = "order-heading";

// The title of /pedido, with how many products the order holds and, on the right, what acts on the whole order.
// Focusable so that removing the last line has somewhere to send the focus.
export function OrderHeading({
  count,
  children,
}: {
  count?: number;
  children?: ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1
          id={ORDER_HEADING_ID}
          tabIndex={-1}
          className="flex items-center gap-3 text-section text-navy outline-none"
        >
          <span className="grid size-11 flex-none place-items-center rounded-md border-2 border-navy bg-celeste shadow-hard-sm">
            <ShoppingCart aria-hidden="true" className="size-6" />
          </span>
          Tu pedido
        </h1>
        {count !== undefined && (
          <p className="text-muted">
            {count === 1 ? "1 producto" : `${count} productos`}
          </p>
        )}
      </div>
      {children}
    </header>
  );
}
