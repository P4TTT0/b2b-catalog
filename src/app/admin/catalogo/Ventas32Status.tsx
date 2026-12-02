import { formatWholeNumber } from "@/catalog/price";
import { HelpTip } from "@/ui/HelpTip";

import { formatDateTime } from "../formatDateTime";
import {
  describeVentas32Status,
  getVentas32Status,
  type Ventas32Status as Status,
} from "./ventas32Sync";

// Codes listed in the disclosure; a stale price list can have many.
const LISTED_CODES = 200;

// Whether the agent in the distributor's PC is still uploading. Red when it needs a look, like the other alert chips
// of the panel. The codes that have a price in Ventas 32 but no article are one click away.
export function Ventas32StatusLine({ status }: { status: Status }) {
  const { problem, text, detail } = describeVentas32Status(status);
  const unknown = status.lastOk?.unknown_codes ?? [];
  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex items-center gap-2">
        <p
          title={
            status.lastAttempt
              ? formatDateTime(status.lastAttempt.received_at)
              : undefined
          }
          className={`rounded-full border-[1.5px] px-3 text-small leading-6 font-bold ${
            problem
              ? "border-error bg-error-bg text-error"
              : "border-line bg-white text-muted"
          }`}
        >
          {text}
        </p>
        {detail && <HelpTip label="Detalle del error">{detail}</HelpTip>}
      </div>
      {unknown.length > 0 && (
        <details className="max-w-full text-small text-muted sm:text-right">
          <summary className="cursor-pointer focus-ring">
            {formatWholeNumber(unknown.length)} códigos de Ventas 32 sin
            producto
          </summary>
          <p className="mt-1 max-w-prose break-words">
            {unknown.slice(0, LISTED_CODES).join(", ")}
            {unknown.length > LISTED_CODES &&
              ` y ${formatWholeNumber(unknown.length - LISTED_CODES)} más`}
          </p>
        </details>
      )}
    </div>
  );
}

export async function Ventas32StatusLoader() {
  return <Ventas32StatusLine status={await getVentas32Status()} />;
}
