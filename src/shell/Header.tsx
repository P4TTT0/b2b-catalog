import { ShoppingCart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import type { Viewer } from "@/auth/viewer";

import type { Category } from "@/catalog/categories";
import { CartCount } from "@/orders/CartCount";
import { pressClasses } from "@/ui/Button";
import { TextBone } from "@/ui/Skeleton";

import { DesktopAccount } from "./Account";
import { AccountNotice } from "./AccountNotice";
import { MobileMenu } from "./MobileMenu";
import { SearchBox } from "./SearchBox";
import { StickyHeader } from "./StickyHeader";
import { TopNav } from "./TopNav";

// Stays on screen: navigation, search and the order are always one click away.
// Both states have the same height, so the page never jumps; it sets the scroll padding on <html> in app/layout.tsx.
export function Header({
  categories,
  viewer,
}: {
  categories: Promise<Category[]>;
  viewer: Promise<Viewer>;
}) {
  return (
    <StickyHeader>
      {/* The sheet: the bar and the account strip share its border and shadow. No overflow-hidden, the menus hang below it;
          the categories panel is placed against it (relative), and while it is open the floating sheet squares its bottom.
          The corners square at once as the panel starts unrolling, and round again only once it has rolled back up (the
          200 ms delay of the panel). */}
      <div className="relative border-b-2 bg-paper transition-[border-width,box-shadow,border-radius] [transition-duration:300ms,300ms,0ms] [transition-delay:0ms,0ms,200ms] ease-out has-[[data-categories-open]]:delay-0 lg:group-data-floating:rounded-md lg:group-data-floating:border-2 lg:group-data-floating:shadow-hard-sm lg:group-data-floating:has-[[data-categories-open]]:rounded-b-none">
        {/* group/row: below lg, while the search panel is open (data-search-open), the field takes the row and the mark,
            the menu button and the cart step aside. */}
        <div className="group/row flex h-[calc(var(--mobile-header-height)-2px)] items-center gap-2 px-(--page-gutter) transition-[padding,height] duration-300 ease-out lg:h-18 lg:gap-3 xl:gap-5 lg:group-data-floating:h-15 lg:group-data-floating:pr-5 lg:group-data-floating:pl-3.5">
          <Link
            href="/"
            aria-label="Distribuidora Lionel, inicio"
            className="flex flex-none items-center gap-2.5 text-navy max-lg:group-has-[[data-search-open]]/row:hidden"
          >
            <Image
              src="/brand/mark.svg"
              alt=""
              width={60}
              height={58}
              className="w-9 flex-none"
            />
            {/* The name only where it fits beside a readable search and the client's name; the 2xl gutter narrows the row
                again until 1700px. Elsewhere the mark alone. */}
            <span className="hidden text-lg leading-none font-bold tracking-tight min-[90rem]:inline 2xl:hidden min-[106.25rem]:inline">
              Distribuidora Lionel
            </span>
          </Link>
          <span
            aria-hidden="true"
            className="hidden h-7 w-0.5 flex-none rounded-full bg-divider lg:block"
          />
          <TopNav categories={categories} />
          <SearchBox />
          <MobileMenu categories={categories} viewer={viewer} />
          {/* The width of a signed-in client's menu at its narrowest, so the search barely moves when the account arrives. */}
          <Suspense
            fallback={<TextBone className="hidden w-28 flex-none lg:flex" />}
          >
            <DesktopAccount viewer={viewer} />
          </Suspense>
          {/* data-cart-target: where the envelope of an added product flies to (useCartFlight). The name comes from the text, so the
              badge can add how many products the cart holds. */}
          <Link
            href="/pedido"
            data-cart-target
            className={`relative flex size-11 flex-none mr-1 mb-1 max-lg:group-has-[[data-search-open]]/row:hidden items-center justify-center rounded-md bg-navy text-white shadow-hard-blue hover:shadow-[6px_6px_0_var(--color-blue)] ${pressClasses} focus-ring`}
          >
            <ShoppingCart aria-hidden="true" className="size-5" />
            <span className="sr-only">Tu pedido</span>
            <Suspense fallback={null}>
              <CartCount viewer={viewer} />
            </Suspense>
          </Link>
        </div>
        <Suspense fallback={null}>
          <AccountNotice viewer={viewer} />
        </Suspense>
      </div>
    </StickyHeader>
  );
}
