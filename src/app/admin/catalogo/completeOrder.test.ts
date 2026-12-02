import { expect, test } from "vitest";

import { completeOrder } from "./completeOrder";

const rows = [
  { id: "a", position: 1 },
  { id: "b", position: 2 },
  { id: "new", position: 3 },
];

test("unknown ids are dropped and rows the list did not know go last, in their order", () => {
  expect(completeOrder(["b", "gone", "a"], rows)).toEqual(["b", "a", "new"]);
});

test("a repeated id counts once", () => {
  expect(completeOrder(["b", "b", "a"], rows)).toEqual(["b", "a", "new"]);
});
