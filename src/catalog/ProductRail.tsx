"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { buttonClasses } from "@/ui/Button";
import { Bone, LoadingStatus, TextBone } from "@/ui/Skeleton";

import { ProductCard, ProductCardSkeleton } from "./ProductCard";
import type { Product } from "./product";

type Scroll = { page: number; pages: number; atStart: boolean; atEnd: boolean };

// How many cards show at once: one and a peek on phones, up to four on wide screens.
const slideClasses =
  "w-[78%] flex-none snap-start md:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)] xl:w-[calc((100%-4.5rem)/4)]";

// Horizontal carousel: native scroll with snap, so touch and keyboard work without extra code.
// Touch screens swipe, so the arrows only show from md.
export function ProductRail({
  id,
  title,
  href,
  linkLabel,
  products,
}: {
  id: string;
  title: string;
  href: string;
  // Replaces "Ver todas", which reads right only after a feminine plural title.
  linkLabel?: string;
  products: Product[];
}) {
  const list = useRef<HTMLUListElement>(null);
  const [scroll, setScroll] = useState<Scroll>({
    page: 0,
    pages: 1,
    atStart: true,
    atEnd: false,
  });

  const measure = useCallback(() => {
    const el = list.current;
    // Zero width: not laid out (hidden or in tests).
    if (!el?.clientWidth) return;
    const width = el.clientWidth;
    // ceil: a partial last page still gets its own dot.
    const pages = Math.max(1, Math.ceil((el.scrollWidth - 1) / width));
    const maxScroll = el.scrollWidth - width;
    const next: Scroll = {
      // Mapped over the real scroll range: the last page is often less than a full width away.
      page:
        maxScroll > 0
          ? Math.round((el.scrollLeft / maxScroll) * (pages - 1))
          : 0,
      pages,
      atStart: el.scrollLeft <= 1,
      atEnd: el.scrollLeft >= maxScroll - 1,
    };
    // Scroll fires on every frame: keep the same state object unless something changed, so the cards do not re-render.
    setScroll((current) =>
      current.page === next.page &&
      current.pages === next.pages &&
      current.atStart === next.atStart &&
      current.atEnd === next.atEnd
        ? current
        : next,
    );
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  // With reduced motion the rail jumps to the next page instead of gliding there.
  const move = (direction: 1 | -1) =>
    list.current?.scrollBy({
      left: direction * list.current.clientWidth,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });

  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      {/* One row on every screen: on phones the title and the button's padding shrink so "Ver todas" never drops below. */}
      <div className="flex items-center justify-between gap-3">
        {/* Inline flow, not flex: a title that wraps keeps the highlight under each line and the sparks after its last word. */}
        <h2
          id={id}
          className="min-w-0 text-section text-navy max-sm:text-[1.75rem]"
        >
          <span className="highlight">{title}</span>
          <Sparks />
        </h2>
        <div className="flex flex-none items-center gap-3">
          <Link
            href={href}
            className={`${buttonClasses("secondary")} relative whitespace-nowrap max-sm:px-3 md:mr-2`}
          >
            {linkLabel ?? (
              <>
                Ver todas
                {/* Two rails on the page: the hidden part tells their links apart. */}
                <span className="sr-only"> las {title.toLowerCase()}</span>
              </>
            )}
          </Link>
          <RailButton
            label={`${title}: anteriores`}
            disabled={scroll.atStart}
            onClick={() => move(-1)}
          >
            <ChevronLeft className="size-5" />
          </RailButton>
          <RailButton
            label={`${title}: siguientes`}
            disabled={scroll.atEnd}
            onClick={() => move(1)}
          >
            <ChevronRight className="size-5" />
          </RailButton>
        </div>
      </div>
      <ul
        ref={list}
        onScroll={measure}
        className="-mx-1 -mt-2 flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto px-1 pt-2 pb-3 [scrollbar-width:none] md:gap-6"
      >
        {products.map((product) => (
          <li key={product.code} className={slideClasses}>
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
      {scroll.pages > 1 && (
        <div
          aria-hidden="true"
          data-testid="rail-dots"
          className="flex justify-center gap-1.5"
        >
          {Array.from({ length: scroll.pages }, (_, page) => (
            <span
              key={page}
              data-active={page === scroll.page}
              className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ease-out ${
                page === scroll.page ? "w-6 bg-navy" : "w-1.5 bg-line"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// The rail's heading row and a screenful of cards. A rail that turns out empty leaves the page, skeleton included.
export function ProductRailSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-5">
      <LoadingStatus label={label} />
      <div className="flex items-center justify-between gap-3">
        <TextBone className="w-48 text-section max-sm:w-36 max-sm:text-[1.75rem]" />
        <Bone className="h-12 w-28 md:mr-2" />
      </div>
      <div className="-mx-1 -mt-2 flex gap-4 overflow-hidden px-1 pt-2 pb-3 md:gap-6">
        {[0, 1, 2, 3].map((card) => (
          <div key={card} className={slideClasses}>
            <ProductCardSkeleton />
          </div>
        ))}
      </div>
    </div>
  );
}

function RailButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  // aria-disabled, not disabled: a disabled button drops keyboard focus, and the next Tab would restart from the top of the page.
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className="hidden size-11 items-center justify-center rounded-full border-2 bg-white text-navy transition-[background-color,scale] duration-150 not-aria-disabled:hover:bg-surface not-aria-disabled:active:scale-90 focus-ring aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:text-line md:flex"
    >
      {children}
    </button>
  );
}

// Three strokes beside the title, as in the design.
function Sparks() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="ml-1 inline-block size-5 align-top text-navy"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M5 9 3 4M10 8l1-6M13 12l5-3" />
    </svg>
  );
}
