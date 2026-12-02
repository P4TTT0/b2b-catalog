import { expect, test } from "vitest";

import {
  fitSize,
  isAcceptedImage,
  MAX_BYTES,
  nextStep,
  RETRY_QUALITY,
} from "./photoResize";

test("a large photo is shrunk to 1600 px on its longest side, keeping the proportion", () => {
  expect(fitSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
  expect(fitSize(3000, 6000)).toEqual({ width: 800, height: 1600 });
});

test("a small photo is never enlarged", () => {
  expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
});

test("a photo under the limit is kept as it came out", () => {
  expect(nextStep(MAX_BYTES, 0.85)).toEqual({ kind: "done" });
});

test("a photo over the limit is tried once more at lower quality, then given up", () => {
  expect(nextStep(MAX_BYTES + 1, 0.85)).toEqual({
    kind: "retry",
    quality: RETRY_QUALITY,
  });
  expect(nextStep(MAX_BYTES + 1, RETRY_QUALITY)).toEqual({ kind: "too-big" });
});

test("JPEG, PNG and WebP are accepted, anything else is not", () => {
  expect(isAcceptedImage({ type: "image/png" })).toBe(true);
  expect(isAcceptedImage({ type: "image/webp" })).toBe(true);
  expect(isAcceptedImage({ type: "image/gif" })).toBe(false);
  expect(isAcceptedImage({ type: "application/pdf" })).toBe(false);
});
