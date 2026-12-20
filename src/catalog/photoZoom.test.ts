import { expect, test } from "vitest";

import {
  clampPan,
  clampScale,
  MAX_SCALE,
  maxScale,
  RESTING_VIEW,
  zoomAt,
} from "./photoZoom";

const size = { width: 400, height: 300 };

test("the scale stays between 1x and 2x", () => {
  expect(clampScale(0.4)).toBe(1);
  expect(clampScale(1.5)).toBe(1.5);
  expect(clampScale(5)).toBe(MAX_SCALE);
});

test("the zoom stops at the photo's own pixels, and at 2x at most", () => {
  const photo = { width: 1600, height: 1200 };
  // A full desktop screen already shows it at 1440 px wide: barely any zoom left.
  expect(maxScale(photo, { width: 1920, height: 1080 })).toBeCloseTo(
    1600 / 1440,
  );
  // On a phone it shows at 390 px: 2x, not the 4x its pixels would hold.
  expect(maxScale(photo, { width: 390, height: 800 })).toBe(MAX_SCALE);
  // Shown larger than its pixels: no zoom.
  expect(
    maxScale({ width: 800, height: 600 }, { width: 1920, height: 1080 }),
  ).toBe(1);
});

test("the photo cannot be panned at 1x", () => {
  const pan = clampPan({ x: 80, y: -80 }, 1, size);
  expect(pan.x).toBeCloseTo(0);
  expect(pan.y).toBeCloseTo(0);
});

test("the pan stops where the edge of the zoomed photo meets the frame", () => {
  expect(clampPan({ x: 500, y: -500 }, 2, size)).toEqual({ x: 200, y: -150 });
  expect(clampPan({ x: 30, y: -20 }, 2, size)).toEqual({ x: 30, y: -20 });
});

test("zooming keeps the point under the focus where it was", () => {
  // 100 px right of the center at 1x lands 100 px further out at 2x, so the photo shifts 100 px back.
  expect(zoomAt(RESTING_VIEW, 2, { x: 100, y: 0 }, size)).toEqual({
    scale: 2,
    x: -100,
    y: 0,
  });
});

test("zooming out to 1x recenters the photo", () => {
  const view = zoomAt({ scale: 2, x: 120, y: -90 }, 1, { x: 40, y: 10 }, size);
  expect(view.scale).toBe(1);
  expect(view.x).toBeCloseTo(0);
  expect(view.y).toBeCloseTo(0);
});
