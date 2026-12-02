"use client";

import { useEffect, useRef } from "react";

// A point is fully visible for HOLD_MS after it is drawn, then fades over FADE_MS. This applies while the button is
// still held too, so a long scribble keeps a bounded tail.
const HOLD_MS = 1500;
const FADE_MS = 1000;
// The fade is drawn in this many alpha steps, so a frame costs a handful of stroke() calls, not one per segment.
const ALPHA_STEPS = 8;
// Samples closer than this (CSS px) to the last kept point add nothing visible.
const MIN_STEP = 1.5;
const MAX_RATIO = 2;
const GRAIN_SIZE = 64;

// Pressing on these keeps its usual meaning (follow, type, select, drag), so a stroke never starts there.
// The header and footer are left out too: a stroke would pass under the sticky header.
const NOT_A_PAPER =
  "a, button, input, textarea, select, label, img, svg, header, footer, [role=button], [role=dialog], [role=combobox], [role=listbox], [contenteditable]";

type Point = { x: number; y: number; at: number };

// 1 while held, then fading to 0; 0 once gone. With reduced motion it goes at once instead of fading.
export function pointOpacity(age: number, reducedMotion: boolean) {
  if (age < HOLD_MS) return 1;
  if (reducedMotion) return 0;
  return Math.max(0, 1 - (age - HOLD_MS) / FADE_MS);
}

// Lets a mouse sketch with the pencil cursor on the page's blank background; the trail erases itself.
// Touch and pen are left alone: dragging there scrolls the page.
export function PencilDoodle() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    // A device without a mouse can never draw, so it gets no listeners and no canvas memory at all.
    if (!canvas || !window.matchMedia("(pointer: fine)").matches) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;

    // Created on the first stroke.
    let context: CanvasRenderingContext2D | null = null;
    let grain: CanvasPattern | null = null;
    const strokes: Point[][] = [];
    let current: Point[] | undefined;
    let held: AbortController | undefined;
    let frame = 0;
    let disposed = false;
    // The canvas covers one screen of the page, from `top`, in CSS pixels.
    let top = 0;
    let width = 0;
    let height = 0;

    // The canvas sits on the page, not on the screen, so the browser scrolls it with the content and a stroke never
    // lags. It never extends past the page's end, or it would lengthen the page; and its width is the page's, not
    // innerWidth, which counts the scrollbar and would stretch strokes away from the pencil's tip.
    function place() {
      // Measured without the canvas: the page cannot get shorter than it, so its old size would stick.
      canvas!.style.height = "0";
      const pageHeight = root.scrollHeight;
      width = root.clientWidth;
      height = Math.min(window.innerHeight, pageHeight);
      top = Math.min(window.scrollY, pageHeight - height);
      Object.assign(canvas!.style, {
        top: `${top}px`,
        width: `${width}px`,
        height: `${height}px`,
      });
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
      // Resizing wipes the canvas, so it only happens when the size changes.
      const backingWidth = Math.round(width * ratio);
      const backingHeight = Math.round(height * ratio);
      if (canvas!.width !== backingWidth || canvas!.height !== backingHeight) {
        canvas!.width = backingWidth;
        canvas!.height = backingHeight;
        context!.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
    }

    function draw(now: number) {
      frame = 0;
      if (disposed) return;
      const reduced = reducedMotion.matches;
      for (let i = strokes.length - 1; i >= 0; i--) {
        const points = strokes[i];
        const alive = points.findIndex(
          (p) => pointOpacity(now - p.at, reduced) > 0,
        );
        points.splice(0, alive === -1 ? points.length : alive);
        if (points.length === 0) strokes.splice(i, 1);
      }
      context!.clearRect(0, 0, width, height);
      if (strokes.length === 0) {
        // Idle: give the backing store back until the next stroke.
        if (!current) canvas!.width = canvas!.height = 0;
        return;
      }
      context!.strokeStyle = grain!;
      context!.lineWidth = 3;
      context!.lineCap = "round";
      for (let step = 1; step <= ALPHA_STEPS; step++) {
        context!.globalAlpha = step / ALPHA_STEPS;
        context!.beginPath();
        for (const points of strokes) {
          if (points.length < 2) continue;
          // Curves through the midpoints smooth out the mouse's jagged samples; each piece takes its point's alpha.
          points.forEach((p, i) => {
            const opacity = pointOpacity(now - p.at, reduced);
            if (Math.ceil(opacity * ALPHA_STEPS) !== step) return;
            const from = i === 0 ? p : midpoint(points[i - 1], p);
            const to = i === points.length - 1 ? p : midpoint(p, points[i + 1]);
            context!.moveTo(from.x, from.y - top);
            context!.quadraticCurveTo(p.x, p.y - top, to.x, to.y - top);
          });
        }
        context!.stroke();
      }
      schedule();
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    const at = (event: PointerEvent): Point => ({
      x: event.clientX + window.scrollX,
      y: event.clientY + window.scrollY,
      at: performance.now(),
    });

    function start(event: PointerEvent) {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if (!(event.target instanceof Element) || !isBlankPaper(event.target))
        return;
      context ??= canvas!.getContext("2d");
      if (!context) return;
      grain ??= context.createPattern(grainTile(), "repeat");
      place();
      current = [at(event)];
      root.dataset.doodling = "";
      // A press on the background would otherwise start selecting the text the stroke passes over.
      window.getSelection()?.removeAllRanges();
      held = new AbortController();
      const { signal } = held;
      document.addEventListener("pointermove", move, { signal });
      document.addEventListener("pointerup", end, { signal });
      document.addEventListener("pointercancel", end, { signal });
      window.addEventListener("blur", end, { signal });
      // Scrolling lifts the pencil: carrying on would join the stroke to wherever the page lands with a long line.
      window.addEventListener("scroll", end, { signal, passive: true });
      // Redrawn now: placing the canvas wiped any strokes still fading.
      schedule();
    }

    // A fast mouse sends one move per frame with the samples in between grouped into it. Reading them all keeps a
    // quick turn round as drawn, instead of a straight jump.
    function move(event: PointerEvent) {
      if (!current) return;
      for (const sample of event.getCoalescedEvents?.() ?? [event]) {
        const point = at(sample);
        const last = current[current.length - 1];
        if (last && Math.hypot(point.x - last.x, point.y - last.y) < MIN_STEP)
          continue;
        current.push(point);
        // A press without movement never becomes a stroke, so it never starts the loop.
        if (current.length >= 2 && !strokes.includes(current))
          strokes.push(current);
      }
      schedule();
    }

    function end() {
      held?.abort();
      held = undefined;
      current = undefined;
      delete root.dataset.doodling;
      // One more frame releases the canvas if the trail already faded while the button was held.
      if (!disposed) schedule();
    }

    document.addEventListener("pointerdown", start);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      end();
      document.removeEventListener("pointerdown", start);
    };
  }, []);

  // Placed on the page by place(), below the sticky header (z-30) and its panels; it never takes a click.
  return (
    <canvas
      ref={canvasRef}
      width={0}
      height={0}
      aria-hidden="true"
      className="pointer-events-none absolute left-0 z-20"
    />
  );
}

function midpoint(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// Navy dots of slightly uneven strength, with rare lighter ones where the lead skips the paper's hollows.
function grainTile() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = GRAIN_SIZE;
  const context = tile.getContext("2d")!;
  const image = context.createImageData(GRAIN_SIZE, GRAIN_SIZE);
  for (let i = 0; i < image.data.length; i += 4) {
    const tooth = Math.random();
    image.data[i] = 0x0a;
    image.data[i + 1] = 0x24;
    image.data[i + 2] = 0x63;
    image.data[i + 3] = 255 * (tooth < 0.05 ? 0.35 : 0.7 + 0.3 * Math.random());
  }
  context.putImageData(image, 0, 0);
  return tile;
}

// Blank paper: not a control or an image, and no text of its own under the press.
export function isBlankPaper(target: Element) {
  if (target.closest(NOT_A_PAPER)) return false;
  return ![...target.childNodes].some(
    (node) =>
      node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== "",
  );
}
