// Product photos are uploaded at 1600 px on the long side. Zooming past the photo's own pixels only blurs it, so the
// zoom stops there, and at 2x at most.
export const MIN_SCALE = 1;
export const MAX_SCALE = 2;

// The photo at its full uploaded size. On a 2x screen 800 px are 1600 pixels: the same file the resting photo already
// loads there, instead of a larger variant of the same pixels.
export const FULL_SIZE = "(min-resolution: 2dppx) 800px, 1600px";

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
// The offset is in pixels from the centered position; the scale is applied around the center.
export type View = Point & { scale: number };

export const RESTING_VIEW: View = { scale: MIN_SCALE, x: 0, y: 0 };

export function clampScale(scale: number, max = MAX_SCALE) {
  return Math.min(Math.max(scale, MIN_SCALE), max);
}

// The largest zoom a photo holds when it fits the frame (object-contain): up to its own pixels, and 2x at most.
export function maxScale(photo: Size, frame: Size) {
  const fit = Math.min(
    frame.width / photo.width,
    frame.height / photo.height,
  );
  return clampScale(1 / fit);
}

// The scaled photo may overflow the frame by half the extra size on each side, so no edge can leave it.
export function clampPan(pan: Point, scale: number, size: Size): Point {
  const limit = (extent: number) => ((scale - 1) * extent) / 2;
  const clamp = (value: number, max: number) =>
    Math.min(Math.max(value, -max), max);
  return {
    x: clamp(pan.x, limit(size.width)),
    y: clamp(pan.y, limit(size.height)),
  };
}

// Changes the scale keeping the photo point under `focal` (relative to the frame's center) where it is.
export function zoomAt(
  view: View,
  scale: number,
  focal: Point,
  size: Size,
  max = MAX_SCALE,
): View {
  const next = clampScale(scale, max);
  const ratio = next / view.scale;
  const pan = clampPan(
    {
      x: focal.x - ratio * (focal.x - view.x),
      y: focal.y - ratio * (focal.y - view.y),
    },
    next,
    size,
  );
  return { scale: next, ...pan };
}
