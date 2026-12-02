import { expect, test } from "vitest";

import { hasBearer } from "./bearer";

const request = (authorization?: string) =>
  new Request("http://localhost/x", {
    headers: authorization ? { authorization } : {},
  });

test("accepts only the exact bearer secret", () => {
  expect(hasBearer(request("Bearer s3cret"), "s3cret")).toBe(true);
  expect(hasBearer(request("Bearer s3cret2"), "s3cret")).toBe(false);
  expect(hasBearer(request("s3cret"), "s3cret")).toBe(false);
  expect(hasBearer(request(), "s3cret")).toBe(false);
});
