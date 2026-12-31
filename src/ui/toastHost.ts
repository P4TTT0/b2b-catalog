import { useSyncExternalStore } from "react";

// The modal dialog that is open, if it registered itself: the browser draws it over everything and makes the page
// behind inert, so the toasts have to live inside it to be seen and used.
let host: HTMLElement | null = null;
const listeners = new Set<() => void>();

export function setToastHost(element: HTMLElement | null) {
  host = element;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useToastHost = () =>
  useSyncExternalStore(
    subscribe,
    () => host,
    () => null,
  );
