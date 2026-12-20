"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

// Pointer events move less than this before it counts as a click, not a drag.
export const DRAG_THRESHOLD = 5;

// A mouse drag starts with the main button; touch and pen have no buttons to tell apart.
export const isPrimaryPress = (event: PointerEvent<HTMLElement>) =>
  event.pointerType !== "mouse" || event.button === 0;

// Reorders a list by dragging with mouse, pen and touch (the HTML5 drag-and-drop API does not fire on touch screens)
// and with the arrow keys. `itemProps(id)` goes on each item and `gripProps(id)` on the element that starts the drag
// and takes the keys: a grip button, or the item itself when it is focusable. A press that starts on another button or
// input inside the grip is left alone. The item under the pointer when it is released is the destination; `onMove`
// gets the indexes, in the order of `ids`. Moving an item by key reinserts its element, which drops the focus: the
// hook gives it back so the next key press keeps moving it, and `announcement` is the text for a live region.
// While dragging, `liftStyle(id)` makes the item follow the pointer and `dropSide(id)` says on which side of the
// item under the pointer the dragged one will land, so the list can draw where it goes.
export function useReorderDrag({
  ids,
  disabled = false,
  axis = "vertical",
  onMove,
}: {
  ids: string[];
  disabled?: boolean;
  // The arrow keys that move an item: up and down, or left and right.
  axis?: "vertical" | "horizontal";
  onMove: (from: number, to: number) => void;
}) {
  const group = useId();
  const start = useRef<{ id: string; x: number; y: number } | null>(null);
  const grips = useRef(new Map<string, HTMLElement>());
  const keepFocus = useRef<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [announcement, setAnnouncement] = useState("");

  // The ids as a string: the effect runs when the order changes, not on every render.
  const order = ids.join("|");
  useEffect(() => {
    if (keepFocus.current) grips.current.get(keepFocus.current)?.focus();
    keepFocus.current = null;
  }, [order]);

  // The lifted item sits under the pointer, so the target is the first item below it.
  function targetAt(x: number, y: number, dragged: string) {
    const stack = document.elementsFromPoint?.(x, y) ?? [
      document.elementFromPoint?.(x, y),
    ];
    for (const element of stack) {
      const item = element?.closest<HTMLElement>(
        `[data-reorder-group="${group}"]`,
      );
      const id = item?.dataset.reorderId;
      if (id && id !== dragged) return id;
    }
    return null;
  }

  function finish() {
    start.current = null;
    setDragging(null);
    setOver(null);
    setOffset({ x: 0, y: 0 });
  }

  const keys =
    axis === "vertical"
      ? { ArrowUp: -1, ArrowDown: 1 }
      : { ArrowLeft: -1, ArrowRight: 1 };

  const gripProps = (id: string) => ({
    ref(node: HTMLElement | null) {
      if (node) grips.current.set(id, node);
      else grips.current.delete(id);
    },
    style: {
      touchAction: "none" as const,
      cursor: disabled ? undefined : dragging === id ? "grabbing" : "grab",
    },
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      const step = (keys as Record<string, number | undefined>)[event.key];
      // Keys pressed on a control inside the grip are its own.
      if (!step || event.target !== event.currentTarget || disabled) return;
      event.preventDefault();
      const from = ids.indexOf(id);
      const to = from + step;
      if (from === -1 || to < 0 || to >= ids.length) return;
      keepFocus.current = id;
      setAnnouncement(`Movido a la posición ${to + 1}`);
      onMove(from, to);
    },
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (disabled || !isPrimaryPress(event)) {
        return;
      }
      const control = (event.target as Element).closest("button, input");
      if (control && control !== event.currentTarget) return;
      start.current = { id, x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const origin = start.current;
      if (!origin || origin.id !== id) return;
      if (
        dragging === null &&
        Math.hypot(event.clientX - origin.x, event.clientY - origin.y) <
          DRAG_THRESHOLD
      ) {
        return;
      }
      setDragging(id);
      setOffset({ x: event.clientX - origin.x, y: event.clientY - origin.y });
      setOver(targetAt(event.clientX, event.clientY, id));
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const origin = start.current;
      if (!origin || origin.id !== id) return;
      if (dragging !== null) {
        const target = targetAt(event.clientX, event.clientY, id);
        const from = ids.indexOf(id);
        const to = target === null ? -1 : ids.indexOf(target);
        if (to !== -1 && from !== -1 && to !== from) onMove(from, to);
        // The click that follows a drag must not press the control the drag started on.
        event.preventDefault();
      }
      finish();
    },
    onPointerCancel: finish,
    // Without it a long press on touch opens the context menu in the middle of the drag.
    onContextMenu(event: { preventDefault: () => void }) {
      if (dragging !== null) event.preventDefault();
    },
  });

  const itemProps = (id: string) => ({
    "data-reorder-group": group,
    "data-reorder-id": id,
  });

  function liftStyle(id: string): CSSProperties | undefined {
    if (dragging !== id) return undefined;
    return {
      position: "relative",
      zIndex: 10,
      transform: `translate(${offset.x}px, ${offset.y}px) scale(1.04)`,
    };
  }

  // Moving forward the item lands after the target; moving back, before it.
  function dropSide(id: string): "before" | "after" | null {
    if (dragging === null || over !== id || over === dragging) return null;
    return ids.indexOf(dragging) < ids.indexOf(id) ? "after" : "before";
  }

  return {
    dragging,
    over,
    announcement,
    itemProps,
    gripProps,
    liftStyle,
    dropSide,
  };
}
