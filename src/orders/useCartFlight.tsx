"use client";

import { Mail, MailOpen } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// An envelope that "stores" the product: it opens above the button on click, seals once the cart has the product,
// then flies in a curve to the header cart ([data-cart-target]), which bumps as it lands. A failed add fades it out.
// Only transform and opacity move, on a small element, so the browser runs it off the main thread and it stays smooth
// while the page re-renders. The curve comes from animating X and Y apart, each with its own easing.
// Decoration only: hidden from screen readers and skipped with reduced motion.
const FLIGHT_MS = 650;
const ARC_PX = 60;
const MARGIN_PX = 16;

type Origin = { x: number; y: number };

// Whether the animation ran to its end: leaving the page cancels it, and a cancelled one rejects.
async function played(animation: Animation) {
  try {
    await animation.finished;
    return true;
  } catch {
    return false;
  }
}

export function useCartFlight() {
  const [origin, setOrigin] = useState<Origin | null>(null);
  // land() runs from the click's closure, which still holds the state from before start(): the ref has the current one.
  const current = useRef<Origin | null>(null);
  const [sealed, setSealed] = useState(false);
  const alongX = useRef<HTMLDivElement>(null);
  const alongY = useRef<HTMLDivElement>(null);
  const envelope = useRef<HTMLDivElement>(null);
  // Leaving the page drops the flight. Next.js keeps a page it leaves hidden (Activity) and shows it again on Back with
  // its state, so an envelope left in the state would come back frozen mid-screen.
  useEffect(
    () => () => {
      current.current = null;
      setOrigin(null);
    },
    [],
  );

  // The envelope pops open above the button as soon as it mounts.
  useLayoutEffect(() => {
    envelope.current?.animate(
      [
        { transform: "scale(0.3)", opacity: 0 },
        { transform: "scale(1.12)", opacity: 1, offset: 0.7 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 280, easing: "ease-out", fill: "forwards" },
    );
  }, [origin]);

  function start(button: HTMLElement) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { left, top, width } = button.getBoundingClientRect();
    setSealed(false);
    current.current = { x: left + width / 2, y: top };
    setOrigin(current.current);
  }

  // Only the flight that is still on: a land() that outlived its page must not clear a newer one.
  function clear(flight: Origin) {
    if (current.current !== flight) return;
    current.current = null;
    setOrigin(null);
  }

  async function land(added: boolean) {
    const body = envelope.current;
    const cart = document.querySelector<HTMLElement>("[data-cart-target]");
    const to = cart?.getBoundingClientRect();
    const from = current.current;
    if (!from) return;
    if (!body) return clear(from);

    // Without a cart box to fly to (a header hidden by the layout), the envelope fades like a failed add.
    if (!added || !cart || !to || (to.width === 0 && to.height === 0)) {
      await played(
        body.animate(
          [{ opacity: 1 }, { opacity: 0, transform: "scale(0.6)" }],
          {
            duration: 200,
            fill: "forwards",
          },
        ),
      );
      return clear(from);
    }

    setSealed(true);
    const sealedIn = await played(
      body.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.1, 0.85)" },
          { transform: "scale(1)" },
        ],
        { duration: 180, easing: "ease-in-out" },
      ),
    );
    if (!sealedIn) return;

    // From the envelope's own center, which sits above the button, to the cart's center.
    const box = body.getBoundingClientRect();
    const dx = to.left + to.width / 2 - (box.left + box.width / 2);
    const dy = to.top + to.height / 2 - (box.top + box.height / 2);
    // The top of the curve: ARC_PX above the higher end, but never past the top of the screen.
    const peak = Math.max(
      Math.min(dy, 0) - ARC_PX,
      MARGIN_PX - (box.top + box.height / 2),
    );
    const timing = { duration: FLIGHT_MS, fill: "forwards" as const };

    alongX.current?.animate(
      [{ transform: "translateX(0)" }, { transform: `translateX(${dx}px)` }],
      { ...timing, easing: "cubic-bezier(0.45, 0, 0.55, 1)" },
    );
    alongY.current?.animate(
      [
        {
          transform: "translateY(0)",
          easing: "cubic-bezier(0.2, 0.6, 0.4, 1)",
        },
        {
          transform: `translateY(${peak}px)`,
          offset: 0.4,
          easing: "cubic-bezier(0.6, 0, 0.8, 0.4)",
        },
        { transform: `translateY(${dy}px)` },
      ],
      timing,
    );
    const arrived = await played(
      body.animate(
        [
          { transform: "scale(1) rotate(0deg)", opacity: 1 },
          { transform: "scale(0.5) rotate(-14deg)", opacity: 0.85 },
        ],
        { ...timing, easing: "ease-in" },
      ),
    );
    if (!arrived) return;

    cart.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.16)" },
        { transform: "scale(1)" },
      ],
      { duration: 280, easing: "ease-out" },
    );
    clear(from);
  }

  const Icon = sealed ? Mail : MailOpen;
  const flight =
    origin &&
    createPortal(
      <div
        ref={alongX}
        aria-hidden="true"
        className="pointer-events-none fixed z-40 will-change-transform"
        style={{ left: origin.x, top: origin.y }}
      >
        <div ref={alongY} className="will-change-transform">
          <div
            ref={envelope}
            className="flex size-12 -translate-x-1/2 -translate-y-[calc(100%+0.5rem)] items-center justify-center rounded-md border-2 bg-white text-navy opacity-0 shadow-hard-sm will-change-transform"
          >
            <Icon className="size-6" />
          </div>
        </div>
      </div>,
      document.body,
    );

  return { start, land, flight };
}
