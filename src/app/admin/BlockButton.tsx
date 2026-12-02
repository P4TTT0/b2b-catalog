import { ActionHint } from "@/ui/ActionHint";
import { ClientActionButton } from "./ClientActionButton";

const BLOCK_HINT = [
  "Un cliente bloqueado no puede ingresar ni ver precios.",
  "Lo podés desbloquear cuando quieras.",
];
const UNBLOCK_HINT = [
  "Al desbloquearlo, vuelve a poder ingresar y ver precios.",
];

// Blocking and unblocking always come with their consequence, wherever the button shows up.
export function BlockButton({
  clientId,
  blocked,
  className,
}: {
  clientId: string;
  blocked: boolean;
  className?: string;
}) {
  return (
    <ActionHint lines={blocked ? UNBLOCK_HINT : BLOCK_HINT}>
      <ClientActionButton
        clientId={clientId}
        action={blocked ? "unblock" : "block"}
        variant="secondary"
        // Red marks blocking as the critical action; unblocking stays neutral.
        className={
          blocked ? className : `not-disabled:text-error ${className ?? ""}`
        }
      >
        {blocked ? "Desbloquear" : "Bloquear"}
      </ClientActionButton>
    </ActionHint>
  );
}
