import { expect, test } from "vitest";

import { NETWORK_FAILURE, settle } from "./settle";

test("an answer from the server passes through", async () => {
  const answer = { ok: true, message: "Listo." };

  expect(await settle(async () => answer)).toBe(answer);
});

test("an action that throws becomes a failure notice instead of an unhandled error", async () => {
  const result = await settle(async () => {
    throw new TypeError("Failed to fetch");
  });

  expect(result).toBe(NETWORK_FAILURE);
  expect(result.ok).toBe(false);
  expect(result.message).toBe(
    "No pudimos guardar. Revisá la conexión y probá de nuevo.",
  );
});
