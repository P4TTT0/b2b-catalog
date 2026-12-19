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
import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { DRAG_THRESHOLD, isPrimaryPress } from "./useReorderDrag";
import { useColumnWidths, type ColumnWidths } from "./useColumnWidths";

export type Column<Row extends RowData> = {
  id: string;
  // Plain text: the label of the sort button and of the resizer.
  header: string;
  cell: (row: Row) => ReactNode;
  align?: "left" | "center" | "right";
  // Initial width in px. Without it the column takes the space the others leave.
  width?: number;
  // Makes the column sortable, in the browser. A click sorts ascending, a second one descending, a third removes it.
  sortBy?: (row: Row) => string | number;
  // Cannot be resized (an actions column).
  fixed?: true;
};

const MIN_WIDTH = 80;
const MAX_WIDTH = 800;
const KEY_STEP = 16;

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

// A table for the admin lists. It keeps its own scroll (horizontal on a phone, vertical when `className` caps the
// height) so the header stays on top: do not put it inside another scrolling box.
export function DataTable<Row extends RowData>({
  id,
  label,
  columns,
  rows,
  rowId,
  empty,
  className = "",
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
}) {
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
        size: column.width ?? MIN_WIDTH,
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

  if (rows.length === 0) return <>{empty}</>;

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
        style={{ minWidth: table.getTotalSize() }}
      >
        <colgroup>
          {table.getAllLeafColumns().map((column) => {
            // A column with no width of its own takes what the others leave.
            const sized =
              widths[column.id] !== undefined || byId.get(column.id)?.width;
            return (
              <col
                key={column.id}
                style={sized ? { width: column.getSize() } : undefined}
              />
            );
          })}
        </colgroup>
        <thead>
          <tr>
            {table
              .getHeaderGroups()[0]!
              .headers.map((header, index, headers) => {
                const column = byId.get(header.column.id)!;
                const last = index === headers.length - 1;
                const sized =
                  widths[column.id] !== undefined || column.width !== undefined;
                const sorted = header.column.getIsSorted();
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
                      !header.column.getCanSort()
                        ? undefined
                        : sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : "none"
                    }
                    className={`sticky top-0 z-10 border-b-2 border-divider bg-surface py-3 pl-3 text-small font-bold tracking-wider text-muted uppercase ${last && !column.fixed ? "pr-6" : "pr-3"} ${ALIGN[column.align ?? "left"]}`}
                  >
                    {header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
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
                    {!column.fixed && (
                      <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Cambiar ancho de ${column.header}`}
                        aria-valuemin={MIN_WIDTH}
                        aria-valuemax={MAX_WIDTH}
                        aria-valuenow={sized ? header.getSize() : undefined}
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
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="hover:bg-surface">
              {row.getAllCells().map((cell) => (
                <td
                  key={cell.id}
                  className={`border-b border-divider px-3 py-3 ${ALIGN[byId.get(cell.column.id)!.align ?? "left"]}`}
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
