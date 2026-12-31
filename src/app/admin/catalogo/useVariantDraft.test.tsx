import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { CatalogResult } from "./actions";
import { useVariantDraft, type Variant } from "./useVariantDraft";
import { saveProductVariants } from "./variantActions";

vi.mock("./variantActions", () => ({ saveProductVariants: vi.fn() }));
vi.mock("@/ui/ResultToast", () => ({ showResult: vi.fn() }));

const red = { id: "a", name: "Rojo", soldOut: false };
const blue = { id: "b", name: "Azul", soldOut: false };

function open(code: string) {
  const hook = renderHook(({ saved }) => useVariantDraft(code, saved), {
    initialProps: { saved: [red, blue] as Variant[] },
  });
  return {
    now: () => hook.result.current,
    save: () => act(async () => hook.result.current.save((failure) => failure)),
    serve: (...saved: Variant[]) => hook.rerender({ saved }),
  };
}

let answer: (result: CatalogResult) => void;
beforeEach(() => {
  vi.mocked(saveProductVariants).mockReset();
  vi.mocked(saveProductVariants).mockImplementation(
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );
});

test("nothing is saved until save, which sends the list and every deleted variant", async () => {
  const panel = open("save");
  act(() => panel.now().change([blue]));
  act(() => panel.now().change([{ ...blue, soldOut: true }]));
  expect(panel.now().dirty).toBe(true);
  expect(saveProductVariants).not.toHaveBeenCalled();

  await panel.save();

  expect(saveProductVariants).toHaveBeenCalledWith(
    "save",
    [{ ...blue, soldOut: true }],
    ["a"],
  );
  expect(panel.now().dirty).toBe(false);
  await act(async () => answer({ ok: true, message: "" }));
  panel.serve({ ...blue, soldOut: true });
  expect(panel.now().dirty).toBe(false);
});

test("a failed save leaves the changes unsaved", async () => {
  const panel = open("fail");
  act(() => panel.now().change([blue, red]));
  await panel.save();
  await act(async () => answer({ ok: false, message: "No." }));

  expect(panel.now().dirty).toBe(true);
  expect(panel.now().variants).toEqual([blue, red]);
});

test("a variant added elsewhere shows last, and a deleted one does not come back", () => {
  const panel = open("merge");
  act(() => panel.now().change([blue]));

  const green = { id: "c", name: "Verde", soldOut: false };
  panel.serve(red, blue, green);

  expect(panel.now().variants).toEqual([blue, green]);
});

test("undoing a change leaves nothing to save", () => {
  const panel = open("undo");
  act(() => panel.now().change([blue, red]));
  act(() => panel.now().change([red, blue]));

  expect(panel.now().dirty).toBe(false);
});
