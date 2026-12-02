import { cleanup } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, vi } from "vitest";

// Without vitest globals, Testing Library cannot register its own cleanup.
afterEach(cleanup);

// Radix tooltips and the account menu measure elements with ResizeObserver, which jsdom lacks.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// cmdk scrolls the highlighted option into view, which jsdom lacks.
Element.prototype.scrollIntoView ??= () => {};

vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site-key");

// The real widget injects Cloudflare's script. This one solves at once, like Cloudflare's always-passing test key.
// Tests that exercise the widget's states override this mock.
vi.mock("@marsidev/react-turnstile", () => ({
  Turnstile: ({ onSuccess }: { onSuccess?: (token: string) => void }) => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => onSuccess?.("test-token"), []);
    return null;
  },
}));
