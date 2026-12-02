"use client";

import { GripVertical } from "lucide-react";
import type { ComponentProps } from "react";

import { ActionHint } from "./ActionHint";

// The handle of a list that is reordered by dragging: spread the `gripProps` of useReorderDrag on it.
export function ReorderGrip({
  label,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <ActionHint
      lines={["Arrastrá para cambiar el orden, o usá las flechas ↑ ↓."]}
    >
      <button
        type="button"
        aria-label={label}
        {...props}
        className="flex size-11 flex-none cursor-grab items-center justify-center rounded-md text-muted hover:bg-surface hover:text-navy focus-ring active:cursor-grabbing"
      >
        <GripVertical aria-hidden="true" className="size-5" />
      </button>
    </ActionHint>
  );
}
