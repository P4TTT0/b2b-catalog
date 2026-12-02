import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

export function Alert({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex w-full gap-3 rounded-md border-2 border-error bg-error-bg p-4 text-left text-small text-ink"
    >
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 size-4.5 flex-none text-error"
      />
      <div className="flex flex-col gap-1">
        <p className="font-bold text-error">{title}</p>
        {children}
      </div>
    </div>
  );
}
