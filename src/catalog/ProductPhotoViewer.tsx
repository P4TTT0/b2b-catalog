"use client";

import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import {
  clampPan,
  FULL_SIZE,
  MAX_SCALE,
  maxScale,
  MIN_SCALE,
  RESTING_VIEW,
  zoomAt,
  type Point,
  type View,
} from "./photoZoom";

const DOUBLE_TAP_MS = 300;
// How far an arrow key moves a zoomed photo, as a share of the frame.
const PAN_STEP = 0.15;
const PAN_KEYS: Record<string, Point> = {
  ArrowLeft: { x: 1, y: 0 },
  ArrowRight: { x: -1, y: 0 },
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
};
// How far a finger may drift and still be a tap, and how far apart two taps may land to be a double tap.
const TAP_SLOP = 12;

const roundButton =
  "absolute flex size-11 items-center justify-center rounded-full border-2 bg-white text-navy focus-ring aria-disabled:opacity-40";

// A product photo filling the screen, for touch and keyboard. A native modal dialog: Escape or the close button
// closes it. The photo zooms up to its own pixels (2x at most) with a pinch, a double tap or the buttons; zoomed, it
// drags and the arrow keys move it; at 1x the arrow keys go through the other photos. Changing photo restores 1x.
export function ProductPhotoViewer({
  urls,
  name,
  start,
  onClose,
}: {
  urls: string[];
  name: string;
  start: number;
  // Receives the photo that was showing, so the gallery behind stays on it.
  onClose: (index: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);
  const [view, setView] = useState<View>(RESTING_VIEW);
  // Known once the photo loads; a full screen may already show it near its own pixels.
  const [max, setMax] = useState(MAX_SCALE);
  // Active fingers (or the mouse) with their last position, and the start of a gesture that may still be a tap.
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef({ origin: { x: 0, y: 0 }, moved: false });
  const lastTap = useRef({ time: 0, x: 0, y: 0 });
  const count = urls.length;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const show = (position: number) => {
    setIndex(position);
    setView(RESTING_VIEW);
  };
  const go = (offset: number) => show((index + offset + count) % count);
  const close = () => dialog.current?.close();

  const frameSize = () => {
    const { width, height } = frame.current!.getBoundingClientRect();
    return { width, height };
  };
  // Positions relative to the frame's center, which is where the scale is applied.
  const fromCenter = ({ x, y }: Point) => {
    const rect = frame.current!.getBoundingClientRect();
    return {
      x: x - rect.left - rect.width / 2,
      y: y - rect.top - rect.height / 2,
    };
  };
  // The scale may depend on the current one (a pinch multiplies it), read from the latest state: several pointer
  // moves can land before a render.
  const zoomTo = (
    scale: number | ((current: number) => number),
    focal: Point = { x: 0, y: 0 },
  ) =>
    setView((view) =>
      zoomAt(
        view,
        typeof scale === "function" ? scale(view.scale) : scale,
        focal,
        frameSize(),
        max,
      ),
    );
  const pan = ({ x, y }: Point) =>
    setView((view) => ({
      ...view,
      ...clampPan({ x: view.x + x, y: view.y + y }, view.scale, frameSize()),
    }));

  const onPointerDown = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const first = pointers.current.size === 0;
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    gesture.current = first
      ? { origin: { x: event.clientX, y: event.clientY }, moved: false }
      : { ...gesture.current, moved: true };
  };

  const onPointerMove = (event: PointerEvent) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    const others = [...pointers.current].filter(
      ([id]) => id !== event.pointerId,
    );
    pointers.current.set(event.pointerId, current);
    const { origin } = gesture.current;
    if (Math.hypot(current.x - origin.x, current.y - origin.y) > TAP_SLOP) {
      gesture.current.moved = true;
    }

    if (others.length === 1) {
      // Pinch: the scale follows the change in the distance between the fingers, around their midpoint.
      const other = others[0][1];
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      // Two touches on the same spot have no distance to compare.
      if (before === 0) return;
      const ratio =
        Math.hypot(current.x - other.x, current.y - other.y) / before;
      zoomTo(
        (scale) => scale * ratio,
        fromCenter({
          x: (current.x + other.x) / 2,
          y: (current.y + other.y) / 2,
        }),
      );
    } else if (others.length === 0) {
      pan({ x: current.x - previous.x, y: current.y - previous.y });
    }
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (gesture.current.moved || pointers.current.size > 0) return;
    const tap = { time: event.timeStamp, x: event.clientX, y: event.clientY };
    const before = lastTap.current;
    const isDouble =
      tap.time - before.time < DOUBLE_TAP_MS &&
      Math.hypot(tap.x - before.x, tap.y - before.y) < TAP_SLOP * 3;
    // After a double tap the next one starts a new pair.
    lastTap.current = isDouble ? { time: 0, x: 0, y: 0 } : tap;
    if (isDouble) {
      zoomTo(view.scale === MIN_SCALE ? max : MIN_SCALE, fromCenter(tap));
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label={name}
      onClose={() => onClose(index)}
      onKeyDown={(event) => {
        const direction = PAN_KEYS[event.key];
        if (event.key === "+") zoomTo(max);
        else if (event.key === "-") zoomTo(MIN_SCALE);
        else if (direction && view.scale > MIN_SCALE) {
          const { width, height } = frameSize();
          pan({
            x: direction.x * width * PAN_STEP,
            y: direction.y * height * PAN_STEP,
          });
        } else if (count > 1 && event.key === "ArrowLeft") go(-1);
        else if (count > 1 && event.key === "ArrowRight") go(1);
        else return;
        event.preventDefault();
      }}
      className="m-0 size-full max-h-none max-w-none overflow-hidden bg-surface p-0"
    >
      {/* touch-none: the browser leaves the pinch and the drag to the handlers below. */}
      <div
        ref={frame}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="absolute inset-0 touch-none select-none"
      >
        <div
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
          // The transform isolates its content: the photo multiplies onto this background, not the dialog's.
          className="absolute inset-0 bg-surface"
        >
          <Image
            src={urls[index]}
            alt={`${name}, foto ${index + 1}`}
            fill
            sizes={FULL_SIZE}
            draggable={false}
            onLoad={(event) => {
              const photo = event.currentTarget;
              setMax(
                maxScale(
                  { width: photo.naturalWidth, height: photo.naturalHeight },
                  frameSize(),
                ),
              );
            }}
            className="object-contain p-4 mix-blend-multiply"
          />
        </div>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar"
        className={`${roundButton} top-4 left-4`}
      >
        <X aria-hidden="true" className="size-5" />
      </button>
      {count > 1 && (
        <>
          <span className="absolute top-4 right-4 rounded-full bg-navy/80 px-2.5 py-0.5 text-small font-bold text-white tabular-nums">
            <span className="sr-only">Foto </span>
            {index + 1}/{count}
          </span>
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={() => go(-1)}
            className={`${roundButton} top-1/2 left-3 -translate-y-1/2`}
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Foto siguiente"
            onClick={() => go(1)}
            className={`${roundButton} top-1/2 right-3 -translate-y-1/2`}
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        </>
      )}
      {/* A photo the screen already shows at its own pixels cannot zoom: buttons that never act would look broken.
          At a limit a button is aria-disabled, not disabled: disabling the focused button would drop the focus out
          of the dialog, and with it the keys. Its click is then a no-op. */}
      {max > MIN_SCALE && (
        <div className="absolute right-4 bottom-4 flex gap-2">
          <button
            type="button"
            aria-label="Alejar"
            aria-disabled={view.scale <= MIN_SCALE}
            onClick={() => zoomTo(MIN_SCALE)}
            className={`${roundButton} static`}
          >
            <Minus aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Acercar"
            aria-disabled={view.scale >= max}
            onClick={() => zoomTo(max)}
            className={`${roundButton} static`}
          >
            <Plus aria-hidden="true" className="size-5" />
          </button>
        </div>
      )}
    </dialog>
  );
}
