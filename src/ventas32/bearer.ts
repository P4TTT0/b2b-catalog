import { createHash, timingSafeEqual } from "node:crypto";

// Constant-time check of "Authorization: Bearer <secret>": both sides are hashed so their lengths do not matter.
export function hasBearer(request: Request, secret: string) {
  const sent = request.headers.get("authorization") ?? "";
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(sent), digest(`Bearer ${secret}`));
}
