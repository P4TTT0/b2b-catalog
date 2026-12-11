"use client";

import { ImagePlus, SearchX } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  type ComponentProps,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";

import { formatPrice } from "@/catalog/price";
import { Badge } from "@/ui/Badge";

import { LoadingLink, useCatalogLoading } from "./CatalogLoading";
import { CategoryPickerButton } from "./CategoryPicker";
import { assignCategory, markSoldOut, setSoldOut } from "./actions";
import type { AdminProductRow } from "./adminProducts";
import {
  categoryPath,
  type CategoryChoice,
} from "./categorias/categoryChoices";
import { PhotoViewer } from "./PhotoViewer";
import { uploadPhotos } from "./photoUpload";
import { useReport, useSave } from "./useSave";

const focus = "focus-ring";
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
        title={count === 0 ? "Soltá fotos acá" : `${count} de 5 fotos`}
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
          {count === 0 ? "Sin foto" : `${count} de 5 fotos`}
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

// A native checkbox in a 44 px target, so the row it sits in is easy to hit.
function RowCheckbox({
  label,
  checked,
  indeterminate = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current) input.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label className="flex size-11 cursor-pointer items-center justify-center">
      <input
        ref={input}
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={onChange}
        className={`size-5 cursor-pointer rounded-sm accent-navy ${focus}`}
      />
    </label>
  );
}

// Appears over the table while rows are selected: what to do with all of them at once.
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
      className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-navy px-6 py-3 text-white"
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

const th = "px-3 py-3 text-small font-bold tracking-wider uppercase";
// A click on these keeps its own meaning: the row does not open under it. The photo viewer is a dialog inside the row.
const INTERACTIVE =
  "a, button, input, select, textarea, label, dialog, [role='switch']";

// The products of the page. The Agotado switch applies at once and rolls back with a notice if the server says no.
// Read only for the products Ventas 32 does not list: nothing to switch or open.
export function ProductTable({
  rows,
  hrefs,
  selected,
  readOnly,
  categories,
}: {
  rows: AdminProductRow[];
  // The product link of each code: it keeps the table's view in the URL.
  hrefs: Record<string, string>;
  selected?: string;
  readOnly: boolean;
  // Every category and subcategory, to name where each product is filed.
  categories: CategoryChoice[];
}) {
  const router = useRouter();
  const save = useSave();
  const { start } = useCatalogLoading();
  const [, startTransition] = useTransition();
  // The codes ticked on this page. The page keys the table by its view, so a new page, search or filter starts empty.
  const [marked, setTicked] = useState<Set<string>>(new Set());
  const pathOf = (id: string) => {
    const choice = categories.find((candidate) => candidate.id === id);
    return choice ? categoryPath(choice) : "";
  };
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

  function change(code: string, soldOut: boolean) {
    startTransition(async () => {
      applyChange({ codes: [code], soldOut });
      await save(() => setSoldOut(code, soldOut));
    });
  }

  // Only what is still on the page: a product that left the list (for example, once filed) is no longer selected.
  const ticked = new Set(
    shown.filter((row) => marked.has(row.code)).map((row) => row.code),
  );

  function toggle(code: string) {
    const next = new Set(ticked);
    if (!next.delete(code)) next.add(code);
    setTicked(next);
  }

  const allTicked = shown.length > 0 && ticked.size === shown.length;

  // The same flow for both bulk actions: the rows change and the selection clears at once, and the save runs behind.
  // If it fails the rows go back and the selection with them. Products with variants that "Marcar agotados" skips go
  // back too, with the warning that says so.
  function applyToSelection(
    change: { soldOut: boolean } | { categoryId: string },
    task: (codes: string[]) => ReturnType<typeof markSoldOut>,
  ) {
    const codes = [...ticked];
    setTicked(new Set());
    startTransition(async () => {
      applyChange({ ...change, codes });
      const result = await save(() => task(codes));
      if (!result.ok) setTicked(new Set(codes));
    });
  }

  if (shown.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
        <SearchX aria-hidden="true" className="size-8 text-muted" />
        <p className="font-bold text-navy">
          No hay productos con estos filtros.
        </p>
        <p className="text-muted">Probá con otra búsqueda o quitá un filtro.</p>
      </div>
    );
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
      <div className="overflow-x-auto">
        <table className="w-full min-w-150 border-collapse tabular-nums">
          <thead>
            <tr className="border-b-2 border-divider bg-surface text-left text-muted">
              {!readOnly && (
                <th scope="col" className="w-px py-1 pl-3">
                  <RowCheckbox
                    label="Seleccionar los productos de la página"
                    checked={allTicked}
                    indeterminate={ticked.size > 0 && !allTicked}
                    onChange={() =>
                      setTicked(
                        allTicked
                          ? new Set()
                          : new Set(shown.map((row) => row.code)),
                      )
                    }
                  />
                </th>
              )}
              <th
                scope="col"
                className={`${th} w-px ${readOnly ? "pl-6" : "pl-1"}`}
              >
                Foto
              </th>
              <th scope="col" className={th}>
                Producto
              </th>
              <th scope="col" className={`${th} w-px text-right`}>
                Precio
              </th>
              <th scope="col" className={`${th} w-px pr-6 text-center`}>
                Agotado
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr
                key={row.code}
                aria-selected={selected === row.code || undefined}
                // A pointer convenience: the name below is the real link, for the keyboard.
                onClick={
                  readOnly
                    ? undefined
                    : (event) => {
                        if (!(event.target as Element).closest(INTERACTIVE)) {
                          start(() =>
                            router.push(hrefs[row.code], { scroll: false }),
                          );
                        }
                      }
                }
                className={`border-b border-divider last:border-b-0 ${
                  selected === row.code
                    ? "bg-surface outline-2 -outline-offset-2 outline-blue"
                    : ticked.has(row.code)
                      ? "bg-celeste/15"
                      : ""
                } ${readOnly ? "" : "cursor-pointer hover:bg-surface"}`}
              >
                {!readOnly && (
                  <td className="py-1 pl-3">
                    <RowCheckbox
                      label={`Seleccionar ${row.code}`}
                      checked={ticked.has(row.code)}
                      onChange={() => toggle(row.code)}
                    />
                  </td>
                )}
                <td className={`py-3 pr-3 ${readOnly ? "pl-6" : "pl-1"}`}>
                  <Photos row={row} />
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {readOnly ? (
                      <span className="font-bold text-navy">{row.name}</span>
                    ) : (
                      <LoadingLink
                        href={hrefs[row.code]}
                        aria-current={
                          selected === row.code ? "true" : undefined
                        }
                        className="text-navy inline-link"
                      >
                        {row.name}
                      </LoadingLink>
                    )}
                    <Chips row={row} />
                  </div>
                  <span className="text-small text-muted">
                    <span className="font-semibold text-ink">{row.code}</span>
                    {" · "}
                    {row.categoryId === null ? (
                      <span
                        className={`${chip} border-warning bg-warning-bg text-warning`}
                      >
                        Sin categoría
                      </span>
                    ) : (
                      pathOf(row.categoryId)
                    )}
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-ink">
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
                </td>
                <td className="py-3 pr-6 pl-3 text-center">
                  {readOnly ? (
                    row.soldOut && <Badge kind="agotado" />
                  ) : (
                    <SoldOutSwitch
                      code={row.code}
                      checked={row.soldOut}
                      onToggle={() => change(row.code, !row.soldOut)}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
