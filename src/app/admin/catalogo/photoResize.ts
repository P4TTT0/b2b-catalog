// Photos are shrunk in the browser before they are sent: the server action takes at most 1 MB and the bucket 1 MiB.
const MAX_SIDE = 1600;
export const MAX_BYTES = 900 * 1024;
const FIRST_QUALITY = 0.85;
export const RETRY_QUALITY = 0.7;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// The size that fits the longest side in MAX_SIDE, keeping the proportion. A smaller image is never enlarged.
export function fitSize(width: number, height: number) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

type Step =
  { kind: "done" } | { kind: "retry"; quality: number } | { kind: "too-big" };

// What to do with a JPEG of this size, made at this quality: keep it, try once at lower quality, or give up.
export function nextStep(bytes: number, quality: number): Step {
  if (bytes <= MAX_BYTES) return { kind: "done" };
  if (quality > RETRY_QUALITY) return { kind: "retry", quality: RETRY_QUALITY };
  return { kind: "too-big" };
}

export function isAcceptedImage(file: { type: string }) {
  return ACCEPTED_TYPES.includes(file.type);
}

function toBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
}

// A JPEG of a JPEG, PNG or WebP file, within the limits. Rejects when the file is no readable image or stays too big.
export async function resizeToJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = fitSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    // JPEG has no transparency: a PNG's clear areas would turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);

    let quality = FIRST_QUALITY;
    for (;;) {
      const blob = await toBlob(canvas, quality);
      if (!blob) throw new Error("No JPEG");
      const step = nextStep(blob.size, quality);
      if (step.kind === "done") return blob;
      if (step.kind === "too-big") throw new Error("Too big");
      quality = step.quality;
    }
  } finally {
    bitmap.close();
  }
}
