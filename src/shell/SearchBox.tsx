"use client";

import { ArrowRight, History, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { featuredProducts, suggestProducts } from "@/catalog/actions";
import { CategoryTag } from "@/catalog/CategoryTag";
import { formatUnitPrice } from "@/catalog/price";
import type { Product } from "@/catalog/product";
import { ProductPhoto } from "@/catalog/ProductPhoto";
import { useRecentSearches } from "@/catalog/recentSearches";
import { searchFrom } from "@/catalog/search";
import { DiscountBadge } from "@/ui/Badge";
import { Bone, TextBone } from "@/ui/Skeleton";

// Waits this long after the last keystroke before asking for suggestions, so typing makes one request, not one per key.
const SUGGEST_DELAY_MS = 200;

// Rows the server returns at most (suggestProducts, featuredProducts), and how many of "Podría interesarte" show
// below lg. The loading skeleton uses the same counts, so nothing jumps when the products arrive.
const SUGGESTION_COUNT = 5;
const FEATURED_BELOW_LG = 3;

const resultsHref = (search: string) =>
  `/categorias?q=${encodeURIComponent(search)}`;

// What the arrows move through, in screen order. search: what the history keeps when the option is chosen.
type Option = { id: string; href: string; search?: string };

// The page the header is on: its path and the search in its URL (?q=).
type Place = { path: string; search?: string };

// The header's search. Focusing it opens a dropdown panel: the recent searches and a few products before typing;
// matching products and all the results while typing. A combobox: the focus stays in
// the field and the arrows move through the options.
// The field shows the search in the URL (?q=).
export function SearchBox() {
  const router = useRouter();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Set while Escape hands the focus back to the field, so that focus does not open the panel again.
  const returning = useRef(false);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [place, setPlace] = useState<Place>();
  const [served, setServed] = useState<Place>();
  // The search this field just sent, until the next page.
  const [asked, setAsked] = useState<string>();
  const [active, setActive] = useState(-1);
  // Where the header ends, measured on opening: the phone panel starts there.
  const [top, setTop] = useState(0);
  const [suggestions, setSuggestions] = useState<{
    search: string;
    products: Product[] | null;
  }>();
  // Empty if the request fails: the section just does not show.
  const [featured, setFeatured] = useState<Product[]>();
  const { recent, add, remove, clear } = useRecentSearches();

  const search = searchFrom(value);

  // The header outlives the page, so the URL can change under the field: a search chip removed, a link, a product,
  // the back button. On every new page the field follows the URL's search, except when the page is the search the
  // field sent: what was typed while it loaded stays.
  if (served !== place) {
    setServed(place);
    setAsked(undefined);
    const arrived = asked !== undefined && place?.search === asked;
    if (!arrived && search !== place?.search) setValue(place?.search ?? "");
  }

  const products =
    search && suggestions?.search === search ? suggestions.products : undefined;

  const optionId = (key: string) => `${id}-${key}`;
  const recentOptions: Option[] = search
    ? []
    : recent.map((r, index) => ({
        // By position: an id cannot hold the spaces of a search.
        id: optionId(`recent-${index}`),
        href: resultsHref(r),
        search: r,
      }));
  const productOptions: Option[] = (products ?? []).map((product) => ({
    id: optionId(`product-${product.code}`),
    href: product.href,
    search,
  }));
  // Only while the field is empty: any typed character hides it.
  const featuredShown = value.trim() ? [] : (featured ?? []);
  const featuredOptions: Option[] = featuredShown.map((product) => ({
    id: optionId(`featured-${product.code}`),
    href: product.href,
  }));
  const allOption: Option | undefined = search
    ? { id: optionId("all"), href: resultsHref(search), search }
    : undefined;
  const options = [
    ...recentOptions,
    ...productOptions,
    ...featuredOptions,
    ...(allOption ? [allOption] : []),
  ];
  const activeOption = open ? options[active] : undefined;

  // Asked only after a pause in the typing; an answer for an older search is ignored.
  useEffect(() => {
    if (!open || !search || suggestions?.search === search) return;
    let stale = false;
    const timer = setTimeout(() => {
      suggestProducts(search)
        .then((found) => !stale && setSuggestions({ search, products: found }))
        .catch(() => !stale && setSuggestions({ search, products: null }));
    }, SUGGEST_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [open, search, suggestions?.search]);

  useEffect(() => {
    if (!open || featured) return;
    let stale = false;
    featuredProducts()
      .then((found) => !stale && setFeatured(found))
      .catch(() => !stale && setFeatured([]));
    return () => {
      stale = true;
    };
  }, [open, featured]);

  useEffect(() => {
    if (activeOption) {
      document
        .getElementById(activeOption.id)
        ?.scrollIntoView?.({ block: "nearest" });
    }
  }, [activeOption]);

  function show() {
    if (returning.current) {
      returning.current = false;
      return;
    }
    if (open) return;
    setTop(
      root.current?.closest("header")?.getBoundingClientRect().bottom ?? 0,
    );
    // Products are asked again on every opening: their prices depend on who is logged in, and logging in or out
    // navigates on the client, so the header and this state outlive the session they were read with.
    setFeatured(undefined);
    setSuggestions(undefined);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setActive(-1);
  }

  // A chosen option remembers what was searched and closes the panel; a link click then navigates on its own. The
  // header stays on the next page, so the field lets go of the focus: focusing it again opens the panel. A search
  // fills the field and is waited for, unless its results are the page already shown: no new page would end the
  // wait. A product leaves the field to its page's URL.
  function choose(option: Option) {
    if (option.search) add(option.search);
    if (option.search && option.href === resultsHref(option.search)) {
      setValue(option.search);
      const shown =
        place?.path === "/categorias" && place.search === option.search;
      if (!shown) setAsked(option.search);
    }
    close();
    input.current?.blur();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      show();
      if (options.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      // From no option, down goes to the first and up to the last.
      setActive((current) =>
        current === -1 && step === -1
          ? options.length - 1
          : (current + step + options.length) % options.length,
      );
    } else if (
      event.key === "Delete" &&
      activeOption &&
      recentOptions.includes(activeOption)
    ) {
      event.preventDefault();
      remove(activeOption.search!);
      setActive(-1);
    }
  }

  return (
    // The panel lives while the focus is in the search: the field, or a control in the panel such as a card's cart
    // counter. Escape from anywhere in it closes the panel and leaves the focus in the field.
    <div
      ref={root}
      data-search-open={open || undefined}
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node | null)) {
          close();
        }
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        close();
        if (document.activeElement !== input.current) {
          returning.current = true;
          input.current?.focus();
        }
      }}
      // From lg it never gets narrower than its placeholder: the account name gives way first.
      className="relative flex min-w-0 flex-1 lg:min-w-64"
    >
      <Suspense fallback={null}>
        <UrlPlace onRead={setPlace} />
      </Suspense>
      <form
        action="/categorias"
        role="search"
        // A client navigation, like the options: the active one, or the results of what was typed. The action is the
        // same address, for a page whose script has not loaded yet.
        onSubmit={(event) => {
          event.preventDefault();
          const option = activeOption ?? {
            id: "",
            href: search ? resultsHref(search) : "/categorias",
            search,
          };
          choose(option);
          router.push(option.href);
        }}
        className="flex h-11 min-w-0 flex-1 items-center rounded-full border-2 bg-white pr-1 pl-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue lg:pl-1.5"
      >
        <label htmlFor={`${id}-input`} className="sr-only">
          Buscar productos
        </label>
        <Search
          aria-hidden="true"
          className="size-4.5 flex-none text-muted lg:hidden"
        />
        <input
          ref={input}
          id={`${id}-input`}
          name="q"
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-view`}
          aria-autocomplete="list"
          aria-activedescendant={activeOption?.id}
          autoComplete="off"
          placeholder="¿Qué estás buscando?"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setActive(-1);
            show();
          }}
          onFocus={show}
          onClick={show}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-base text-ellipsis outline-none placeholder:text-muted"
        />
        {/* Inside the field, on every screen size (below lg the open panel also takes the header row): it empties the
            field and leaves the search, like the system search bars. A press keeps the focus in the field, like a press in
            the panel, and the click lets it go. */}
        {open && (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setValue("");
              input.current?.blur();
            }}
            className="h-8 flex-none rounded-full px-2.5 text-small font-bold text-navy transition-colors hover:text-blue focus-ring"
          >
            Cancelar
          </button>
        )}
        {/* An icon, so the placeholder keeps the room. Below lg the phone keyboard submits the search. */}
        <button
          type="submit"
          className="hidden size-8 flex-none items-center justify-center rounded-full bg-celeste text-navy transition-[filter,scale] duration-150 hover:brightness-95 active:scale-95 lg:flex"
        >
          <Search aria-hidden="true" className="size-4.5" />
          <span className="sr-only">Buscar</span>
        </button>
      </form>

      {/* Below lg a full-width sheet right under the header (fixed: the field is only part of the row) that slides out
          from behind it like the menu panel, on the same cream; from lg a dropdown that hangs from the field, as wide as it
          (the root is the field's own box, so the same inset-x-0 gives it the field's edges). The clip box hides the
          sheet while it is behind the header and leaves room for its shadow; it stays visible while the sheet slides back. The panel lives while the focus is in the search, so a press inside
          it keeps the focus in the field: an option still gets its click. */}
      <div
        id={`${id}-view`}
        aria-hidden={!open}
        onMouseDown={(event) => event.preventDefault()}
        style={{ "--search-top": `${top}px` } as CSSProperties}
        className={`fixed inset-x-0 top-(--search-top) z-10 [clip-path:inset(0_0_-2rem_0)] transition-[visibility] duration-240 lg:absolute lg:top-full lg:mt-2 lg:[clip-path:none] lg:transition-none ${
          open ? "visible" : "invisible lg:hidden"
        }`}
      >
        <div
          className={`max-h-[calc(100dvh-var(--search-top))] overflow-y-auto overscroll-contain border-b-2 bg-cream shadow-panel transition-[translate] motion-reduce:translate-y-0 motion-reduce:transition-none lg:max-h-[calc(100dvh-var(--search-top)-1.5rem)] lg:translate-y-0 lg:rounded-md lg:border-2 lg:bg-paper lg:shadow-hard-sm lg:transition-none ${
            open
              ? "translate-y-0 duration-380 ease-[cubic-bezier(0.22,1,0.36,1)]"
              : "-translate-y-[105%] duration-220 ease-in"
          }`}
        >
          <div className="flex flex-col gap-5 p-4 lg:p-5">
            {/* Only a failed or empty search shows its message; the others are for screen readers alone. */}
            <p
              aria-live="polite"
              className={
                products === null || products?.length === 0
                  ? "text-small text-muted"
                  : "sr-only"
              }
            >
              {search &&
                (products === undefined
                  ? "Buscando…"
                  : products === null
                    ? "No pudimos cargar las sugerencias. Probá de nuevo."
                    : products.length === 0
                      ? `No encontramos productos para “${search}”.`
                      : `Sugerencias para “${search}”`)}
            </p>

            {!search && recent.length > 0 && (
              <Section
                title="Búsquedas recientes"
                action={
                  <button
                    type="button"
                    onClick={() => {
                      clear();
                      setActive(-1);
                    }}
                    className="text-small font-bold text-navy transition-colors hover:text-blue focus-ring"
                  >
                    Borrar todo
                  </button>
                }
              >
                <ul
                  role="listbox"
                  aria-label="Búsquedas recientes"
                  className="flex flex-col"
                >
                  {recent.map((r, index) => (
                    <li
                      key={r}
                      role="presentation"
                      className="flex items-center gap-1 border-b-2 border-dashed border-divider last:border-b-0"
                    >
                      <Link
                        id={recentOptions[index].id}
                        role="option"
                        aria-selected={activeOption === recentOptions[index]}
                        href={recentOptions[index].href}
                        onClick={() => choose(recentOptions[index])}
                        className={optionClasses(
                          activeOption === recentOptions[index],
                          "flex min-h-11 flex-1 items-center gap-3 rounded-sm px-2",
                        )}
                      >
                        <History
                          aria-hidden="true"
                          className="size-4 flex-none text-muted"
                        />
                        <span className="truncate">{r}</span>
                      </Link>
                      {/* Pointer only: from the keyboard, Delete removes the active search. */}
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={`Borrar “${r}” del historial`}
                        onClick={() => {
                          remove(r);
                          setActive(-1);
                        }}
                        className="flex size-9 flex-none items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-navy"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {search && products === undefined && (
              <Section title="Productos">
                <SuggestionSkeleton count={SUGGESTION_COUNT} />
              </Section>
            )}

            {search && products && products.length > 0 && (
              <Section title="Productos">
                <ul
                  role="listbox"
                  aria-label="Productos"
                  className="flex flex-col gap-2"
                >
                  {products.map((product, index) => (
                    <li key={product.code} role="presentation">
                      <ProductOption
                        product={product}
                        option={productOptions[index]}
                        active={activeOption === productOptions[index]}
                        onChoose={choose}
                      />
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {!search && featured === undefined && (
              <Section title="Podría interesarte">
                <SuggestionSkeleton
                  count={SUGGESTION_COUNT}
                  visibleBelowLg={FEATURED_BELOW_LG}
                />
              </Section>
            )}

            {featuredShown.length > 0 && (
              <Section title="Podría interesarte">
                <ul
                  role="listbox"
                  aria-label="Podría interesarte"
                  className="flex flex-col gap-2"
                >
                  {featuredShown.map((product, index) => (
                    // Three below lg, so the phone sheet stays short.
                    <li
                      key={product.code}
                      role="presentation"
                      className={
                        index >= FEATURED_BELOW_LG
                          ? "hidden lg:block"
                          : undefined
                      }
                    >
                      <ProductOption
                        product={product}
                        option={featuredOptions[index]}
                        active={activeOption === featuredOptions[index]}
                        onChoose={choose}
                      />
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {allOption && (
              <ul role="listbox" aria-label="Todos los resultados">
                <li role="presentation">
                  <Link
                    id={allOption.id}
                    role="option"
                    aria-selected={activeOption === allOption}
                    href={allOption.href}
                    onClick={() => choose(allOption)}
                    className={optionClasses(
                      activeOption === allOption,
                      "flex min-h-11 items-center justify-between gap-3 rounded-md border-2 bg-white px-4 font-bold text-navy",
                    )}
                  >
                    <span className="truncate">
                      Ver todos los resultados para “{search}”
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-5 flex-none"
                    />
                  </Link>
                </li>
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// The URL is runtime data, read in its own boundary: the field stays in the prerendered shell and is never replaced
// once it resolves, so nothing typed meanwhile is lost. Renders nothing; it hands the search (?q=) to the field.
function UrlPlace({ onRead }: { onRead: (place: Place) => void }) {
  const path = usePathname();
  const search = searchFrom(useSearchParams().get("q"));
  useEffect(() => onRead({ path, search }), [path, search, onRead]);
  return null;
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-bold text-navy">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// The active option looks hovered and wears the focus outline, since the real focus stays in the field. Its fill
// overrides the option's own white one.
function optionClasses(active: boolean, layout: string) {
  return `${layout} transition-colors hover:bg-surface focus-ring ${
    active ? "bg-surface! outline-2 -outline-offset-2 outline-blue" : ""
  }`;
}

// Bones shaped like ProductOption rows (same border, padding and photo), hidden from assistive tech: the "Buscando…"
// line is what a screen reader hears.
function SuggestionSkeleton({
  count,
  visibleBelowLg = count,
}: {
  count: number;
  visibleBelowLg?: number;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={`flex items-center gap-3 rounded-md border-2 border-divider bg-white p-1.5 pr-3 ${
            index >= visibleBelowLg ? "hidden lg:flex" : ""
          }`}
        >
          <Bone className="size-12 flex-none rounded-sm" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <TextBone className="w-3/5 text-small" />
            <TextBone className="w-2/5 text-small" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Photo, name and category tag, then the discount badge (public, like on the cards) and the price without IVA, which only
// reaches approved clients.
function ProductOption({
  product,
  option,
  active,
  onChoose,
}: {
  product: Product;
  option: Option;
  active: boolean;
  onChoose: (option: Option) => void;
}) {
  const { name, category, imageUrl, price, salePrice, discountPercent } =
    product;
  return (
    <Link
      id={option.id}
      role="option"
      aria-selected={active}
      href={option.href}
      onClick={() => onChoose(option)}
      className={optionClasses(
        active,
        "flex h-full items-center gap-3 rounded-md border-2 border-divider bg-white p-1.5 pr-3 hover:border-navy",
      )}
    >
      <span className="relative flex size-12 flex-none items-center justify-center overflow-hidden rounded-sm bg-surface">
        <ProductPhoto
          src={imageUrl}
          alt=""
          icon={category.icon}
          sizes="48px"
          className="object-contain p-1 mix-blend-multiply"
          iconClassName="size-6 text-line"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-small font-bold text-ink">
          {name}
        </span>
        <CategoryTag category={category} className="mt-1 self-start" />
      </span>
      {/* On the right: the old price struck through over the price to pay, then the discount tag. */}
      <span className="flex flex-none items-center gap-3">
        <span className="flex flex-col items-end">
          {price !== undefined && salePrice !== undefined && (
            <del className="text-small text-muted">
              <span className="sr-only">Precio anterior: </span>
              {formatUnitPrice(price)}
            </del>
          )}
          {price !== undefined ? (
            <span className="font-bold text-navy">
              {salePrice !== undefined && (
                <span className="sr-only">Precio de oferta: </span>
              )}
              {formatUnitPrice(salePrice ?? price)}
            </span>
          ) : (
            <span className="hidden text-small text-muted sm:inline">
              Precio para clientes
            </span>
          )}
        </span>
        {discountPercent !== undefined && (
          <DiscountBadge percent={discountPercent} />
        )}
      </span>
    </Link>
  );
}
