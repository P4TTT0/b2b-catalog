"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CatalogSkeleton, CategoriesSkeleton } from "../AdminSkeletons";

import {
  createContext,
  useContext,
  useOptimistic,
  useTransition,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  type TransitionStartFunction,
} from "react";

const CATEGORIES_PATH = "/admin/catalogo/categorias";

type Loading = {
  pending: boolean;
  start: TransitionStartFunction;
  // The view a tab click is taking the catalog to, until it arrives; null the rest of the time. Set inside `start`.
  target: string | null;
  setTarget: (path: string) => void;
};

const LoadingContext = createContext<Loading | null>(null);

// Lets whatever starts a navigation (the column filters, the pills, the pages, the tabs) tell the body that new content is on
// its way, without either knowing about the other.
export function CatalogLoadingProvider({ children }: { children: ReactNode }) {
  const [pending, start] = useTransition();
  const [target, setTarget] = useOptimistic<string | null, string>(
    null,
    (_current, path) => path,
  );
  return (
    <LoadingContext value={{ pending, start, target, setTarget }}>
      {children}
    </LoadingContext>
  );
}

export function useCatalogLoading() {
  const context = useContext(LoadingContext);
  if (!context) {
    throw new Error("useCatalogLoading needs a CatalogLoadingProvider");
  }
  return context;
}

// The view under the tabs. A click on the other tab swaps it at once for the loading shape of the view it is going to,
// so the old one does not linger while the new one loads; anything else keeps the current content on screen (see
// LoadingFrame).
export function CatalogBody({ children }: { children: ReactNode }) {
  const { pending, target } = useCatalogLoading();
  const pathname = usePathname();
  if (pending && target && target !== pathname) {
    return target === CATEGORIES_PATH ? (
      <CategoriesSkeleton />
    ) : (
      <CatalogSkeleton />
    );
  }
  return children;
}

// Keeps the current content on screen, a little faded, while the next one loads.
export function LoadingFrame({ children }: { children: ReactNode }) {
  const { pending } = useCatalogLoading();
  return (
    <div
      aria-busy={pending}
      className={`transition-opacity duration-150 motion-reduce:transition-none ${
        pending ? "opacity-60" : ""
      }`}
    >
      {children}
    </div>
  );
}

// A click that asks for a new tab, window or download: the browser handles it.
export const opensElsewhere = (event: MouseEvent) =>
  event.button !== 0 ||
  event.metaKey ||
  event.ctrlKey ||
  event.shiftKey ||
  event.altKey;

// A link inside the catalog: it never scrolls the page to the top and it navigates inside the catalog's transition, so
// the body fades while the next view loads. `scrollToPanel` brings the top of the list panel it sits in into view, for
// the pages of a long list. Without a provider it is a plain link that still keeps the scroll.
export function LoadingLink({
  href,
  scrollToPanel = false,
  onClick,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "scroll"> & {
  href: string;
  scrollToPanel?: boolean;
}) {
  const router = useRouter();
  const loading = useContext(LoadingContext);

  return (
    <Link
      {...props}
      href={href}
      scroll={false}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || opensElsewhere(event) || !loading) return;
        event.preventDefault();
        if (scrollToPanel) {
          event.currentTarget.closest("section")?.scrollIntoView({
            block: "start",
          });
        }
        loading.start(() => router.push(href, { scroll: false }));
      }}
    />
  );
}
