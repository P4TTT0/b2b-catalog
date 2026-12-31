"use client";

import { ImagePlus, SearchX } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useOptimistic,
  useState,
  useTransition,
} from "react";

import { formatPrice } from "@/catalog/price";
import { Badge } from "@/ui/Badge";
import { searchFrom } from "@/catalog/search";
import { DataTable, type Column } from "@/ui/DataTable";

import { LoadingLink, useCatalogLoading } from "./CatalogLoading";
import { CategoryPickerButton, categoryFilterOptions } from "./CategoryPicker";
import { assignCategory, markSoldOut, setSoldOut } from "./actions";
import type { AdminProductRow, CatalogPage } from "./adminProducts";
import {
  CATALOG_TABLE_ID,
  catalogHref,
  type CatalogOrder,
  type CatalogQuery,
} from "./catalogQuery";
import {
  categoryPath,
  type CategoryChoice,
} from "./categorias/categoryChoices";
import { PhotoViewer } from "./PhotoViewer";
import { photoCount } from "./photoCount";
import { uploadPhotos } from "./photoUpload";
import { useReport, useSave } from "./useSave";

const focus = "focus-ring";
// The text of the search the URL carries: "" when it has no word to search.
const normalizeSearch = (typed: string) => searchFrom(typed) ?? "";

const chip =
  "inline-block rounded-full border-[1.5px] px-2 text-[11px] leading-5 font-bold whitespace-nowrap";

function Chips({ row }: { row: AdminProductRow }) {
  if (!row.forReview && !row.onSale && !row.isNew) return null;
  return (
    <>
      {row.forReview && (
        <span className={`${chip} border-warning bg-warning-bg text-warning`}>
          Para revisar
        </span>
      )}
      {row.onSale && (
        <span className={`${chip} border-success bg-success-bg text-success`}>
          Oferta
        </span>
      )}
      {row.isNew && (
        <span className={`${chip} border-blue bg-surface text-blue`}>
          Novedad
        </span>
      )}
    </>
  );
}

// Neutral on purpose: the photo area is never tinted, a missing photo only gets a dashed outline.
// It takes image files dropped on it, which become the product's next photos.
function Photos({ row }: { row: AdminProductRow }) {
  const report = useReport();
  const [over, setOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [viewing, setViewing] = useState(false);
  const count = row.photoUrls.length;

  async function drop(files: File[]) {
    setUploading(true);
    try {
      report(await uploadPhotos(row.code, files, count));
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void drop([...event.dataTransfer.files]);
        }}
        title={count === 0 ? "Soltá fotos acá" : photoCount(count)}
        className={`relative flex size-14 items-center justify-center overflow-hidden rounded-sm border-2 bg-white text-muted ${
          over
            ? "border-blue outline-2 outline-offset-2 outline-blue"
            : count > 0
              ? "border-divider"
              : "border-dashed border-line"
        } ${uploading ? "animate-pulse motion-reduce:animate-none" : ""}`}
      >
        {count > 0 ? (
          // A button, so a click opens the photos and the row does not open its panel under it.
          <button
            type="button"
            onClick={() => setViewing(true)}
            aria-label={`Ver fotos de ${row.code}`}
            className={`absolute inset-0 ${focus}`}
          >
            <Image
              src={row.photoUrls[0]}
              alt=""
              fill
              sizes="56px"
              className="object-contain p-0.5"
            />
          </button>
        ) : (
          <ImagePlus aria-hidden="true" className="size-5" />
        )}
        {count > 1 && (
          <span className="pointer-events-none absolute right-0 bottom-0 rounded-tl-sm bg-navy px-1 text-[11px] leading-4 font-bold text-white">
            {count}
          </span>
        )}
        <span className="sr-only">
          {count === 0 ? "Sin foto" : photoCount(count)}
        </span>
      </div>
      {/* Outside the cell, so the viewer neither takes files dropped on it nor shows the cell's title. */}
      {viewing && (
        <PhotoViewer
          urls={row.photoUrls}
          start={0}
          onClose={() => setViewing(false)}
        />
      )}
    </>
  );
}

// The track follows the "Mostrar" switch of the catalog filters, in navy so "on" reads at a glance in a long table.
// Takes the props and ref of a hint trigger (ActionHint), which wraps it in the variants editor.
export function SoldOutSwitch({
  code,
  checked,
  onToggle,
  ...trigger
}: {
  code: string;
  checked: boolean;
  onToggle: () => void;
} & ComponentProps<"button">) {
  return (
    <button
      {...trigger}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`Agotado ${code}`}
      onClick={onToggle}
      className={`flex min-h-11 min-w-11 items-center justify-center rounded-md ${focus}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 flex-none items-center rounded-full border-2 px-0.5 transition-colors duration-150 motion-reduce:transition-none ${
          checked ? "justify-end bg-navy" : "bg-white"
        }`}
      >
        <span
          className={`size-4.5 rounded-full ${checked ? "bg-white" : "bg-navy"}`}
        />
      </span>
    </button>
  );
}

// Appears over the table while rows are selected: what to do with all of them at once. Rows are ticked top to bottom,
// so it sticks to the top of the screen while the table scrolls by: under the phone's admin bar (62 px: 44 px button,
// 8 px padding each side and its 2 px border), and below that bar and the admin rail (z-5, under their z-10).
function SelectionBar({
  count,
  categories,
  onCategory,
  onSoldOut,
  onClear,
}: {
  count: number;
  categories: CategoryChoice[];
  onCategory: (categoryId: string) => void;
  onSoldOut: () => void;
  onClear: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Acciones sobre la selección"
      className="sticky top-15.5 z-5 flex flex-wrap items-center gap-x-4 gap-y-2 bg-navy px-6 py-3 text-white lg:top-0"
    >
      <strong>
        {count} {count === 1 ? "seleccionado" : "seleccionados"}
      </strong>
      <CategoryPickerButton
        label="Asignar categoría"
        choices={categories}
        onPick={onCategory}
      />
      <button
        type="button"
        onClick={onSoldOut}
        className={`min-h-11 rounded-md border-2 border-white px-3.5 font-bold hover:bg-white/15 ${focus}`}
      >
        Marcar agotados
      </button>
      <button
        type="button"
        onClick={onClear}
        className="ml-auto min-h-11 rounded-sm font-bold transition-colors hover:text-celeste focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-celeste"
      >
        Quitar selección
      </button>
    </div>
  );
}

// What the rows show before the server answers: the Agotado switch of a product, or a bulk action on several.
type RowChange =
  | { codes: string[]; soldOut: boolean }
  | { codes: string[]; categoryId: string };

// The products of the page. The Agotado switch applies at once and rolls back with a notice if the server says no.
// Read only for the products Ventas 32 does not list: nothing to switch or open.
export function ProductTable({
  rows,
  query,
  hrefs,
  selected,
  readOnly,
  categories,
  filterCategories,
}: {
  rows: AdminProductRow[];
  // The view the rows belong to: the sort links keep it.
  query: CatalogQuery;
  // The product link of each code: it keeps the table's view in the URL.
  hrefs: Record<string, string>;
  selected?: string;
  readOnly: boolean;
  // Every category and subcategory, to name where each product is filed.
  categories: CategoryChoice[];
  // The same, by slug, for the category filter.
  filterCategories: CatalogPage["categories"];
}) {
  const router = useRouter();
  const save = useSave();
  const { pending, start } = useCatalogLoading();
  const [, startTransition] = useTransition();
  // The codes ticked on this page. A new view (page, search or filter) starts empty; opening the drawer keeps them.
  const [marked, setTicked] = useState<Set<string>>(new Set());
  const view = catalogHref(query);
  // The view now on screen: a save that fails after the view changed must not tick rows of the old one.
  const currentView = useRef(view);
  useEffect(() => {
    currentView.current = view;
  }, [view]);
  const [markedView, setMarkedView] = useState(view);
  if (markedView !== view) {
    setMarkedView(view);
    setTicked(new Set());
  }
  // The filters show the choice at once, while the URL catches up.
  const [filters, showFilters] = useOptimistic(
    query,
    (current, changes: Partial<CatalogQuery>) => ({ ...current, ...changes }),
  );
  // The view the next change builds on: the last one asked for, so two changes in a row (or a search that lands after
  // a pick) add up instead of the second dropping the first. Once nothing is loading it is the view the URL has.
  const latest = useRef(query);
  useEffect(() => {
    if (!pending) latest.current = query;
  }, [pending, query]);
  // The filters live in the URL, so a reload and the back button keep them; the page starts over and the open product
  // closes. The current rows stay on screen while the new ones load.
  const filterBy = useCallback(
    (changes: Partial<CatalogQuery>, shown = true) => {
      const next = { ...latest.current, ...changes, page: 1 };
      latest.current = next;
      start(() => {
        if (shown) showFilters(changes);
        router.replace(catalogHref(next), { scroll: false });
      });
    },
    [router, showFilters, start],
  );
  const search = useCallback(
    (q: string) => filterBy({ q: q || undefined }, false),
    [filterBy],
  );

  const [shown, applyChange] = useOptimistic(
    rows,
    (current, change: RowChange) =>
      current.map((row) =>
        change.codes.includes(row.code)
          ? "soldOut" in change
            ? { ...row, soldOut: change.soldOut }
            : { ...row, categoryId: change.categoryId }
          : row,
      ),
  );

  const categoryOptions = useMemo(
    () => categoryFilterOptions(filterCategories),
    [filterCategories],
  );

  const columns = useMemo<Column<AdminProductRow>[]>(() => {
    const pathOf = (id: string) => {
      const choice = categories.find((candidate) => candidate.id === id);
      return choice ? categoryPath(choice) : "";
    };
    function change(code: string, soldOut: boolean) {
      startTransition(async () => {
        applyChange({ codes: [code], soldOut });
        await save(() => setSoldOut(code, soldOut));
      });
    }
    return [
      {
        id: "photo",
        header: "Foto",
        width: 120,
        fixed: true,
        filter: readOnly
          ? undefined
          : {
              type: "options",
              label: "Foto",
              options: [
                { value: "con", label: "Con foto" },
                { value: "sin", label: "Sin foto" },
              ],
              value: filters.photo,
              onChange: (photo) =>
                filterBy({ photo: photo as CatalogQuery["photo"] }),
            },
        cell: (row) => <Photos row={row} />,
      },
      {
        id: "name",
        header: "Producto",
        sortable: true,
        filter: {
          type: "text",
          label: "Buscar por código o nombre",
          value: query.q ?? "",
          normalize: normalizeSearch,
          onChange: search,
          pending,
        },
        cell: (row) => (
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {readOnly ? (
                <span className="font-bold text-navy">{row.name}</span>
              ) : (
                <LoadingLink
                  href={hrefs[row.code]}
                  aria-current={selected === row.code ? "true" : undefined}
                  className="text-navy inline-link"
                >
                  {row.name}
                </LoadingLink>
              )}
              <Chips row={row} />
            </div>
            <span className="text-small text-muted">
              <span className="font-semibold text-ink">{row.code}</span>
            </span>
          </>
        ),
      },
      {
        id: "category",
        header: "Categoría",
        width: 200,
        filter: readOnly
          ? undefined
          : {
              type: "options",
              label: "Categoría",
              options: categoryOptions,
              value: filters.category,
              onChange: (category) => filterBy({ category }),
            },
        cell: (row) =>
          row.categoryId === null ? (
            <span
              className={`${chip} border-warning bg-warning-bg text-warning`}
            >
              Sin categoría
            </span>
          ) : (
            <span className="text-small text-muted">
              {pathOf(row.categoryId)}
            </span>
          ),
      },
      {
        id: "price",
        header: "Precio",
        align: "right",
        width: 150,
        sortable: true,
        filter: readOnly
          ? undefined
          : {
              type: "options",
              label: "Precio",
              options: [
                { value: "si", label: "En oferta" },
                { value: "no", label: "Sin oferta" },
              ],
              value: filters.sale,
              onChange: (sale) =>
                filterBy({ sale: sale as CatalogQuery["sale"] }),
            },
        cell: (row) => (
          <span className="font-bold whitespace-nowrap text-ink">
            {row.price === null ? (
              <span className="font-normal text-muted">Sin precio</span>
            ) : row.salePrice === null ? (
              formatPrice(row.price)
            ) : (
              <>
                <span className="block text-small font-normal text-muted line-through">
                  {formatPrice(row.price)}
                </span>
                {formatPrice(row.salePrice)}
              </>
            )}
          </span>
        ),
      },
      {
        id: "soldOut",
        header: "Agotado",
        align: "center",
        width: 130,
        fixed: true,
        filter: readOnly
          ? undefined
          : {
              type: "options",
              label: "Agotado",
              options: [
                { value: "si", label: "Sí" },
                { value: "no", label: "No" },
              ],
              value: filters.soldOut,
              onChange: (soldOut) =>
                filterBy({ soldOut: soldOut as CatalogQuery["soldOut"] }),
            },
        cell: (row) =>
          readOnly ? (
            row.soldOut && <Badge kind="agotado" />
          ) : (
            <SoldOutSwitch
              code={row.code}
              checked={row.soldOut}
              onToggle={() => change(row.code, !row.soldOut)}
            />
          ),
      },
    ];
  }, [
    applyChange,
    categories,
    categoryOptions,
    filterBy,
    filters,
    hrefs,
    pending,
    query.q,
    readOnly,
    save,
    search,
    selected,
  ]);

  // Only what is still on the page: a product that left the list (for example, once filed) is no longer selected.
  const ticked = new Set(
    shown.filter((row) => marked.has(row.code)).map((row) => row.code),
  );

  // The same flow for both bulk actions: the rows change and the selection clears at once, and the save runs behind.
  // If it fails the rows go back and the selection with them. Products with variants that "Marcar agotados" skips go
  // back too, with the warning that says so.
  function applyToSelection(
    change: { soldOut: boolean } | { categoryId: string },
    task: (codes: string[]) => ReturnType<typeof markSoldOut>,
  ) {
    const codes = [...ticked];
    const startedIn = view;
    setTicked(new Set());
    startTransition(async () => {
      applyChange({ ...change, codes });
      const result = await save(() => task(codes));
      if (!result.ok && currentView.current === startedIn) {
        setTicked(new Set(codes));
      }
    });
  }

  return (
    <>
      {ticked.size > 0 && (
        <SelectionBar
          count={ticked.size}
          categories={categories}
          onCategory={(id) =>
            applyToSelection({ categoryId: id }, (codes) =>
              assignCategory(codes, id),
            )
          }
          onSoldOut={() => applyToSelection({ soldOut: true }, markSoldOut)}
          onClear={() => setTicked(new Set())}
        />
      )}
      <DataTable
        id={CATALOG_TABLE_ID}
        label="Productos"
        columns={columns}
        rows={shown}
        rowId={(row) => row.code}
        sort={
          query.order && {
            id: query.order.column,
            descending: query.order.descending,
          }
        }
        sortHref={(id, next) =>
          catalogHref({
            ...query,
            order: next && {
              column: id as CatalogOrder["column"],
              descending: next.descending,
            },
            page: 1,
          })
        }
        // A pointer convenience: the name is the real link, for the keyboard. Read only rows have neither.
        rowHref={readOnly ? undefined : (row) => hrefs[row.code]}
        selectedRowId={selected}
        rowClassName={(row) =>
          ticked.has(row.code) && selected !== row.code ? "bg-celeste/15" : ""
        }
        selection={
          readOnly
            ? undefined
            : {
                selected: ticked,
                onChange: setTicked,
                label: (row) => `Seleccionar ${row.code}`,
                allLabel: "Seleccionar los productos de la página",
              }
        }
        navigate={(href) => start(() => router.push(href, { scroll: false }))}
        empty={
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <SearchX aria-hidden="true" className="size-8 text-muted" />
            <p className="font-bold text-navy">
              No hay productos con estos filtros.
            </p>
            <p className="text-muted">
              Probá con otra búsqueda o quitá un filtro.
            </p>
          </div>
        }
      />
    </>
  );
}
