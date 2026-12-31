"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// In px, as the classes below draw them (px too, so a larger default font does not move them apart): a thumbnail and
// its gap, and the strip's padding and border.
const THUMB = 52;
const STEP = THUMB + 8;
const EDGES = 20;
// The free space the strip leaves on the sides of the photo.
const MARGIN = 24;
// When not all fit: the current photo in the middle and at most two on each side.
const MAX_SHOWN = 5;

// How many thumbnails show at once in a photo frame of this width: all of them, or an odd number, so that one is in
// the middle. Before the frame is measured (0) the strip is hidden and shows them all.
export function shownThumbs(count: number, frameWidth: number) {
  const fit = Math.floor((frameWidth - MARGIN - EDGES + STEP - THUMB) / STEP);
  if (frameWidth === 0 || count <= fit) return count;
  const shown = Math.min(fit, MAX_SHOWN);
  return Math.max(1, shown % 2 === 0 ? shown - 1 : shown);
}

// The thumbnails at the bottom of a photo frame (a `group`), over the photo, on hover or focus. When they do not all
// fit, the strip is a carousel with no scrollbar: the current photo stays in the middle, and scrolling the strip
// (finger, trackpad or wheel) selects the photo that reaches it.
export function PhotoThumbs({
  urls,
  current,
  onSelect,
  renderPhoto,
}: {
  urls: string[];
  current: number;
  onSelect: (index: number) => void;
  renderPhoto: (url: string) => ReactNode;
}) {
  const count = urls.length;
  const list = useRef<HTMLUListElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  const shown = shownThumbs(count, frameWidth);
  const carousel = shown < count;
  // Whether a finger or a trackpad moves the strip. The scroll that centers a photo chosen elsewhere passes over the
  // ones in between, which must not be selected.
  const byHand = useRef(false);
  const selectedByHand = useRef<number | null>(null);
  const wheeled = useRef(0);

  useEffect(() => {
    const frame = list.current?.parentElement;
    if (!frame) return;
    const observer = new ResizeObserver(() => setFrameWidth(frame.clientWidth));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!carousel) return;
    // The strip is already there, still under the finger.
    const inPlace = selectedByHand.current === current;
    selectedByHand.current = null;
    if (inPlace) return;
    byHand.current = false;
    list.current?.scrollTo({
      left: current * STEP,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [carousel, current, shown]);

  // A mouse wheel only scrolls up and down: here each notch goes one photo. Past the first or the last one the page
  // scrolls as usual. Not onWheel: React's listener is passive and could not stop the page.
  useEffect(() => {
    const strip = list.current;
    if (!strip || !carousel) return;
    const onWheel = (event: WheelEvent) => {
      // Zooming, or a scroll of the page that began elsewhere and only passes over the strip.
      if (event.ctrlKey || !event.cancelable) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        byHand.current = true;
        return;
      }
      const next = current + Math.sign(event.deltaY);
      if (next < 0 || next >= count) return;
      event.preventDefault();
      wheeled.current += event.deltaY;
      if (Math.abs(wheeled.current) < STEP) return;
      wheeled.current = 0;
      onSelect(next);
    };
    strip.addEventListener("wheel", onWheel, { passive: false });
    return () => strip.removeEventListener("wheel", onWheel);
  }, [carousel, count, current, onSelect]);

  function onScroll() {
    if (!carousel || !byHand.current || !list.current) return;
    const index = Math.min(
      count - 1,
      Math.max(0, Math.round(list.current.scrollLeft / STEP)),
    );
    if (index === current) return;
    selectedByHand.current = index;
    onSelect(index);
  }

  const width = shown * STEP - (STEP - THUMB) + EDGES;
  return (
    <ul
      ref={list}
      onScroll={onScroll}
      onTouchMove={() => {
        byHand.current = true;
      }}
      // The side padding lets the first and the last photo reach the middle.
      style={
        carousel ? { width, paddingInline: (width - 4 - THUMB) / 2 } : undefined
      }
      className={`pointer-events-none absolute bottom-3 left-1/2 flex w-fit max-w-[calc(100%-1.5rem)] -translate-x-1/2 translate-y-2 gap-[8px] overflow-x-auto rounded-md border-2 bg-paper/90 p-[8px] opacity-0 transition-[opacity,translate] [scrollbar-width:none] group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:translate-y-0 group-has-[:focus-visible]:opacity-100 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 ${
        carousel ? "snap-x snap-mandatory overscroll-x-contain" : ""
      }`}
    >
      {urls.map((url, index) => (
        <li key={index} className="flex-none snap-center">
          <button
            type="button"
            aria-label={`Ver foto ${index + 1}`}
            aria-current={index === current ? "true" : undefined}
            // A long strip is one tab stop: the frame's arrows reach the other photos.
            tabIndex={carousel && index !== current ? -1 : undefined}
            onClick={() => onSelect(index)}
            className={`relative block size-[52px] overflow-hidden rounded-sm border-2 bg-surface transition-colors focus-ring ${
              index === current
                ? "border-navy"
                : "border-divider hover:border-blue"
            }`}
          >
            {renderPhoto(url)}
          </button>
        </li>
      ))}
    </ul>
  );
}
