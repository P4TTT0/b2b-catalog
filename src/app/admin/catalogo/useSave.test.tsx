import { act, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";

import { useSave } from "./useSave";
import { ResultToaster } from "@/ui/ResultToast";

const wrapper = ({ children }: { children: ReactNode }) => (
  <>
    <ResultToaster />
    {children}
  </>
);

test("a saved change is silent", async () => {
  const { result } = renderHook(() => useSave(), { wrapper });

  await act(async () => {
    await result.current(async () => ({ ok: true, message: "Listo." }));
  });

  expect(screen.queryByText("Listo.")).toBeNull();
});

test("the first failure stays on screen next to the failures of the changes that depended on it", async () => {
  const { result } = renderHook(() => useSave(), { wrapper });

  await act(async () => {
    await result.current(async () => ({ ok: false, message: "Primero." }));
    await result.current(async () => ({ ok: false, message: "Después." }));
  });

  await screen.findByText("Primero.");
  await screen.findByText("Después.");
});
