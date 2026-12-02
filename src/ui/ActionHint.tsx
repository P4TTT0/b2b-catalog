"use client";

import * as Tooltip from "@radix-ui/react-tooltip";
import { createContext, useContext, type ReactNode } from "react";

// Where the hints are drawn. A modal <dialog> sits in the browser's top layer, above everything in the body, so a hint
// opened inside it must be drawn inside it too. The dialog provides itself; elsewhere the body is used.
export const HintContainerContext = createContext<HTMLElement | null>(null);

// One provider for the whole admin, so moving between hints skips the open delay.
export function ActionHintProvider({ children }: { children: ReactNode }) {
  return <Tooltip.Provider delayDuration={200}>{children}</Tooltip.Provider>;
}

// Explains what an action does. The child must be a single element that takes a ref and props (a button). It opens on
// hover and on focus, in a portal, so the scrolling lists cannot clip it.
// The hint comes in lines that the caller breaks: a box whose text wraps on its own keeps its max width and leaves
// empty space after the shorter lines, while explicit lines let it shrink to the longest one.
export function ActionHint({
  lines,
  side,
  open,
  onOpenChange,
  children,
}: {
  lines: string[];
  side?: "top" | "right";
  // For a trigger that must also open on tap, which Radix leaves out.
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const container = useContext(HintContainerContext);
  return (
    <Tooltip.Root open={open} onOpenChange={onOpenChange}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal container={container}>
        <Tooltip.Content
          side={side}
          sideOffset={8}
          // Inside the drawer the viewport is not the limit: the dialog clips whatever leaves it.
          collisionBoundary={container ?? undefined}
          collisionPadding={container ? 8 : 12}
          className="z-20 max-w-[min(28rem,var(--radix-tooltip-content-available-width))] rounded-md border-2 bg-white p-3 text-small text-ink shadow-panel"
        >
          {lines.map((line, index) => (
            <span key={line} className="block">
              {index > 0 && " "}
              {line}
            </span>
          ))}
          <Tooltip.Arrow className="fill-navy" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
