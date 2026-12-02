import { useSyncExternalStore } from "react";

import { searchWords } from "./search";

const KEY = "recent-searches";
const MAX_RECENT = 3;
const EMPTY: string[] = [];

// The searches this browser made, newest first. Nothing reaches the server.
// Storage can be missing or blocked (private windows, blocked site data): then there is no history.
export function useRecentSearches() {
  const recent = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    recent,
    add: (search: string) => write(withSearch(recent, search)),
    remove: (search: string) => write(recent.filter((s) => s !== search)),
    clear: () => write([]),
  };
}

// The same words, in any case or accent, are one search: the newest spelling moves to the front.
export function withSearch(recent: string[], search: string): string[] {
  const trimmed = search.trim();
  if (searchWords(trimmed).length === 0) return recent;
  const key = searchWords(trimmed).join(" ");
  return [
    trimmed,
    ...recent.filter((s) => searchWords(s).join(" ") !== key),
  ].slice(0, MAX_RECENT);
}

// useSyncExternalStore needs the same array while storage holds the same text.
let cached: { text: string | null; list: string[] } = {
  text: null,
  list: EMPTY,
};

function read(): string[] {
  try {
    const text = localStorage.getItem(KEY);
    if (text !== cached.text) {
      const parsed: unknown = text ? JSON.parse(text) : [];
      const list = Array.isArray(parsed)
        ? parsed.filter((s): s is string => typeof s === "string")
        : EMPTY;
      cached = { text, list };
    }
    return cached.list;
  } catch {
    return EMPTY;
  }
}

function write(list: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(KEY));
}

// The storage event only reaches other tabs; this tab hears its own custom event.
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(KEY, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(KEY, onChange);
  };
}
