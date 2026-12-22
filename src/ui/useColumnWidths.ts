"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

export type ColumnWidths = Record<string, number>;

const NONE: ColumnWidths = {};

// The widths the user dragged a table to, kept per table in this browser.
export function useColumnWidths(tableId: string) {
  const key = `datatable:${tableId}:widths`;

  const subscribe = useCallback(
    (notify: () => void) => {
      window.addEventListener("storage", notify);
      window.addEventListener(key, notify);
      return () => {
        window.removeEventListener("storage", notify);
        window.removeEventListener(key, notify);
      };
    },
    [key],
  );

  // The raw text is the snapshot: it compares by value, so storage that did not change causes no render.
  const text = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    // No saved widths on the server and on hydration, so the first paint matches.
    () => null,
  );

  const widths = useMemo(() => parse(text), [text]);

  const save = useCallback(
    (next: ColumnWidths) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        return;
      }
      // The storage event only reaches other tabs.
      window.dispatchEvent(new Event(key));
    },
    [key],
  );

  return [widths, save] as const;
}

function parse(text: string | null): ColumnWidths {
  if (!text) return NONE;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return NONE;
    }
    return Object.fromEntries(
      Object.entries(value).filter(
        ([, width]) => typeof width === "number" && Number.isFinite(width),
      ),
    );
  } catch {
    return NONE;
  }
}
