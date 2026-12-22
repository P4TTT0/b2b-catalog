"use client";

import {
  columnSizingFeature,
  createSortedRowModel,
  flexRender,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortFn,
} from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { DRAG_THRESHOLD, isPrimaryPress } from "./useReorderDrag";
import { HeaderFilter, type ColumnFilter } from "./HeaderFilter";
import { useColumnWidths, type ColumnWidths } from "./useColumnWidths";

export type { ColumnFilter };

export type Column<Row extends RowData> = {
  id: string;
  // Plain text: the label of the sort button and of the resizer.
  header: string;
  cell: (row: Row) => ReactNode;
  align?: "left" | "center" | "right";
  // Initial width in px. Without it the column takes the space the others leave, so it has no resizer and no saved
  // width: with every column sized, the browser would spread the spare room over all of them, the fixed ones too.
  width?: number;
  // Makes the column sortable, in the browser. A click sorts ascending, a second one descending, a third removes it.
  sortBy?: (row: Row) => string | number;
  // Makes the column sortable on the server (`sortHref`).
  sortable?: true;
  // Cannot be resized (an actions column).
  fixed?: true;
  // Puts a filter under the header label. It lives in the caller's state (the address, on the server); see ColumnFilter.
  filter?: ColumnFilter;
};

const MIN_WIDTH = 80;
const MAX_WIDTH = 800;
// What a column with no width asks for before the table scrolls sideways; on a wider screen it takes what is left.
const FLEXIBLE_WIDTH = 240;
const KEY_STEP = 16;
// The checkbox column: a 44 px target and the padding on its left.
const SELECT_WIDTH = 56;
// A click on these keeps its own meaning: the row does not open under it. A dialog (the photo viewer) can sit in a row.
const INTERACTIVE =
  "a, button, input, select, textarea, label, dialog, [role='switch'], [role='separator']";

const features = tableFeatures({
  rowSortingFeature,
  columnSizingFeature,
  sortedRowModel: createSortedRowModel(),
});

// Spanish order (accents) and numbers inside text ("2" before "10").
// The row type does not matter here, and SortFn is invariant in it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const compare: SortFn<typeof features, any> = (a, b, columnId) => {
  const x: unknown = a.getValue(columnId);
  const y: unknown = b.getValue(columnId);
  if (typeof x === "number" && typeof y === "number") return x - y;
  return String(x).localeCompare(String(y), "es", { numeric: true });
};

const ALIGN = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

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
        className="size-5 cursor-pointer rounded-sm accent-navy focus-ring"
      />
    </label>
  );
}

// A table for the admin lists. It keeps its own scroll (horizontal on a phone, vertical when `className` caps the
// height) so the header stays on top: do not put it inside another scrolling box.
// By default it sorts the rows it gets. With `sortHref` the rows already come sorted by the server: `sort` says how, and
// a click on a header goes to the address the caller builds for the next state.
export function DataTable<Row extends RowData>({
  id,
  label,
  columns,
  rows,
  rowId,
  empty,
  className = "",
  sort,
  sortHref,
  selection,
  rowHref,
  selectedRowId,
  rowClassName,
  navigate,
}: {
  id: string;
  // Names the scrollable region for screen readers.
  label: string;
  // Keep it stable between renders (module constant or useMemo): the table rebuilds its columns when it changes.
  columns: Column<Row>[];
  rows: Row[];
  rowId: (row: Row) => string;
  empty: ReactNode;
  className?: string;
  // The order the server applied to the rows.
  sort?: { id: string; descending: boolean };
  // The address of the next sort of a column: ascending, then descending, then none (`undefined`). Makes the
  // `sortable` columns clickable.
  sortHref?: (
    columnId: string,
    next: { id: string; descending: boolean } | undefined,
  ) => string;
  // Adds a checkbox column, and a checkbox in the header that selects every row (or clears them). The caller owns the
  // selection; without this prop there is no checkbox column.
  selection?: {
    selected: ReadonlySet<string>;
    onChange: (selected: Set<string>) => void;
    // The accessible name of the checkbox of a row, and of the header one.
    label: (row: Row) => string;
    allLabel: string;
  };
  // Makes a click on a row go here, unless it hits a control (a link, a button, a switch...). Keep a real link in the
  // row for the keyboard.
  rowHref?: (row: Row) => string;
  // The row open in a panel: marked and highlighted.
  selectedRowId?: string;
  rowClassName?: (row: Row) => string;
  // How the table goes to an address (a sort, a row). Defaults to the router; pass it to run inside a transition.
  navigate?: (href: string) => void;
}) {
  const router = useRouter();
  const go =
    navigate ?? ((href: string) => router.push(href, { scroll: false }));
  const [saved, save] = useColumnWidths(id);
  // The widths while a drag is going on; saved only when it ends.
  const [dragged, setDragged] = useState<ColumnWidths | null>(null);
  // Set from the press on a resizer; `moved` once the pointer has gone past the threshold.
  const drag = useRef<{
    startX: number;
    startWidth: number;
    width: number;
    moved: boolean;
  } | null>(null);
  const widths = dragged ?? saved;

  const defs = useMemo(
    () =>
      columns.map((column): ColumnDef<typeof features, Row> => ({
        id: column.id,
        header: column.header,
        cell: ({ row }) => column.cell(row.original),
        ...(column.sortBy && {
          accessorFn: column.sortBy,
          sortFn: compare,
          sortDescFirst: false,
        }),
        size: column.width ?? FLEXIBLE_WIDTH,
        minSize: MIN_WIDTH,
        maxSize: MAX_WIDTH,
      })),
    [columns],
  );

  const table = useTable({
    features,
    columns: defs,
    data: rows,
    getRowId: rowId,
    state: { columnSizing: widths },
  });

  // With filters the header stays, or the one that narrowed the rows to none could not be cleared.
  const filterable = columns.some((column) => column.filter);
  if (rows.length === 0 && !filterable) return <>{empty}</>;

  const sortOnServer = (columnId: string, sorted: "asc" | "desc" | false) => {
    const next =
      sorted === "desc"
        ? undefined
        : { id: columnId, descending: sorted === "asc" };
    go(sortHref!(columnId, next));
  };

  const selected = selection?.selected;
  const allSelected =
    selected !== undefined && rows.every((row) => selected.has(rowId(row)));
  const toggle = (code: string) => {
    const next = new Set(selected);
    if (!next.delete(code)) next.add(code);
    selection!.onChange(next);
  };
  const openRow = (row: Row) => (event: MouseEvent) => {
    if ((event.target as Element).closest(INTERACTIVE)) return;
    go(rowHref!(row));
  };

  const byId = new Map(columns.map((column) => [column.id, column]));

  // The browser spreads spare room over the columns, so the rendered width can differ from the saved one: measure it.
  const clamp = (width: number) =>
    Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)));

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (!isPrimaryPress(event)) return;
    const startWidth = event.currentTarget.parentElement!.offsetWidth;
    drag.current = {
      startX: event.clientX,
      startWidth,
      width: startWidth,
      moved: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const moveDrag = (columnId: string, event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current) return;
    const dx = event.clientX - current.startX;
    if (!current.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
    current.moved = true;
    current.width = clamp(current.startWidth + dx);
    setDragged({ ...saved, [columnId]: current.width });
  };
  const endDrag = (columnId: string) => {
    const current = drag.current;
    drag.current = null;
    if (current?.moved) save({ ...saved, [columnId]: current.width });
    setDragged(null);
  };
  const cancelDrag = () => {
    drag.current = null;
    setDragged(null);
  };
  const resizeWithKey = (
    columnId: string,
    event: KeyboardEvent<HTMLElement>,
  ) => {
    const step =
      event.key === "ArrowLeft"
        ? -KEY_STEP
        : event.key === "ArrowRight"
          ? KEY_STEP
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const current = event.currentTarget.parentElement!.offsetWidth;
    save({ ...saved, [columnId]: clamp(current + step) });
  };
  const resetWidth = (columnId: string) => {
    const rest = { ...saved };
    delete rest[columnId];
    save(rest);
  };

  // The table keeps 24 px at both ends. After the checkbox column the first column sits close to it.
  const edges = (index: number, last: boolean) =>
    `${index > 0 ? "pl-3" : selection ? "pl-1" : "pl-6"} ${last ? "pr-6" : "pr-3"}`;

  return (
    // A scrollable region must be focusable, or the keyboard cannot scroll it. isolate keeps the sticky header's and
    // the resizers' z-index inside the table, under the admin rail and drawers.
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={`isolate overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-celeste ${className}`}
    >
      <table
        className="w-full table-fixed border-separate border-spacing-0 tabular-nums"
        style={{
          minWidth: table.getTotalSize() + (selection ? SELECT_WIDTH : 0),
        }}
      >
        <colgroup>
          {selection && <col style={{ width: SELECT_WIDTH }} />}
          {table.getAllLeafColumns().map((column) => (
            <col
              key={column.id}
              style={
                byId.get(column.id)!.width === undefined
                  ? undefined
                  : { width: column.getSize() }
              }
            />
          ))}
        </colgroup>
        <thead>
          <tr>
            {selection && (
              <th
                scope="col"
                className="sticky top-0 z-10 border-b-2 border-divider bg-surface py-1 pl-3"
              >
                {rows.length > 0 && (
                  <RowCheckbox
                    label={selection.allLabel}
                    checked={allSelected}
                    indeterminate={selection.selected.size > 0 && !allSelected}
                    onChange={() =>
                      selection.onChange(
                        allSelected ? new Set() : new Set(rows.map(rowId)),
                      )
                    }
                  />
                )}
              </th>
            )}
            {table
              .getHeaderGroups()[0]!
              .headers.map((header, index, headers) => {
                const column = byId.get(header.column.id)!;
                const last = index === headers.length - 1;
                const canSort = sortHref
                  ? column.sortable === true
                  : column.sortBy !== undefined;
                const sorted = sortHref
                  ? sort?.id === column.id
                    ? sort.descending
                      ? "desc"
                      : "asc"
                    : false
                  : header.column.getIsSorted();
                const label = flexRender(
                  header.column.columnDef.header,
                  header.getContext(),
                );
                return (
                  <th
                    key={header.id}
                    scope="col"
                    // The resizer inside would otherwise become part of the name.
                    aria-label={column.header}
                    aria-sort={
                      !canSort
                        ? undefined
                        : sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : "none"
                    }
                    className={`sticky top-0 z-10 border-b-2 border-divider bg-surface py-3 text-small font-bold tracking-wider text-muted uppercase ${edges(index, last)} ${ALIGN[column.align ?? "left"]}`}
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={
                          sortHref
                            ? () => sortOnServer(column.id, sorted)
                            : header.column.getToggleSortingHandler()
                        }
                        className="inline-flex items-center gap-1 rounded-sm uppercase hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
                      >
                        {label}
                        <span aria-hidden className="w-3">
                          {sorted === "asc"
                            ? "↑"
                            : sorted === "desc"
                              ? "↓"
                              : ""}
                        </span>
                      </button>
                    ) : (
                      label
                    )}
                    {column.filter && <HeaderFilter filter={column.filter} />}
                    {!column.fixed && column.width !== undefined && (
                      <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Cambiar ancho de ${column.header}`}
                        aria-valuemin={MIN_WIDTH}
                        aria-valuemax={MAX_WIDTH}
                        aria-valuenow={header.getSize()}
                        tabIndex={0}
                        onKeyDown={(event) => resizeWithKey(column.id, event)}
                        onPointerDown={startDrag}
                        onPointerMove={(event) => moveDrag(column.id, event)}
                        onPointerUp={() => endDrag(column.id)}
                        onPointerCancel={cancelDrag}
                        onLostPointerCapture={cancelDrag}
                        onDoubleClick={() => resetWidth(column.id)}
                        className={`group absolute top-0 right-0 z-20 flex h-full w-6 cursor-col-resize ${last ? "" : "translate-x-1/2"} touch-none justify-center focus-visible:outline-none`}
                      >
                        <span className="block h-full w-0.5 group-hover:bg-celeste group-focus-visible:bg-celeste" />
                      </div>
                    )}
                  </th>
                );
              })}
          </tr>
        </thead>
        <tbody className="[&>tr:last-child>td]:border-b-0">
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length + (selection ? 1 : 0)}>{empty}</td>
            </tr>
          )}
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              aria-selected={row.id === selectedRowId || undefined}
              onClick={rowHref && openRow(row.original)}
              className={`${rowHref ? "cursor-pointer hover:bg-surface" : ""} ${
                row.id === selectedRowId
                  ? "bg-surface outline-2 -outline-offset-2 outline-blue"
                  : ""
              } ${rowClassName?.(row.original) ?? ""}`}
            >
              {selection && (
                <td className="border-b border-divider py-1 pl-3">
                  <RowCheckbox
                    label={selection.label(row.original)}
                    checked={selection.selected.has(row.id)}
                    onChange={() => toggle(row.id)}
                  />
                </td>
              )}
              {row.getAllCells().map((cell, index, cells) => (
                <td
                  key={cell.id}
                  className={`border-b border-divider py-3 ${edges(index, index === cells.length - 1)} ${ALIGN[byId.get(cell.column.id)!.align ?? "left"]}`}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
