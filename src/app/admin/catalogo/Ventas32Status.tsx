import { HelpTip } from "@/ui/HelpTip";

import { formatDateTime } from "../formatDateTime";
import {
  describeVentas32Status,
  getVentas32Status,
  type Ventas32Status as Status,
} from "./ventas32Sync";

// Whether the agent in the distributor's PC is still uploading, as a badge like the site's (src/ui/Badge.tsx): red
// when it needs a look.
export function Ventas32StatusLine({ status }: { status: Status }) {
  const { problem, text, detail } = describeVentas32Status(status);
  return (
    <div className="flex items-center gap-2">
      <p
        title={
          status.lastAttempt
            ? formatDateTime(status.lastAttempt.received_at)
            : undefined
        }
        className={`rounded-sm border-2 px-2 py-1 text-small font-bold ${
          problem
            ? "border-error bg-error-bg text-error shadow-[2px_2px_0_var(--color-error)]"
            : "border-navy bg-white text-navy shadow-[2px_2px_0_var(--color-navy)]"
        }`}
      >
        {text}
      </p>
      {detail && <HelpTip label="Detalle del error">{detail}</HelpTip>}
    </div>
  );
}

export async function Ventas32StatusLoader() {
  return <Ventas32StatusLine status={await getVentas32Status()} />;
}
