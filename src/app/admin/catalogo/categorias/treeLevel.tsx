"use client";

import { Trash2 } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";

import { ActionHint } from "@/ui/ActionHint";
import { useReorderDrag } from "@/ui/useReorderDrag";

import type { CatalogResult } from "../actions";
import { orderedBy } from "../completeOrder";
import { useSave } from "../useSave";
import { createCategory, reorderCategories } from "./actions";
import type { AdminCategory, AdminCategoryNode } from "./adminCategories";

export const focus = "focus-ring";

type Change<T> =
  | { kind: "add"; category: T }
  | { kind: "rename"; id: string; name: string }
  | { kind: "style"; id: string; style: CategoryStyle }
  | { kind: "remove"; id: string }
  | { kind: "order"; ids: string[] };

export type CategoryStyle = Partial<Pick<AdminCategoryNode, "icon" | "accent">>;

function applyChange<T extends AdminCategory>(
  list: T[],
  change: Change<T>,
): T[] {
  switch (change.kind) {
    case "add":
      return [...list, change.category];
    case "rename":
      return list.map((c) =>
        c.id === change.id ? { ...c, name: change.name } : c,
      );
    case "style":
      return list.map((c) =>
        c.id === change.id ? { ...c, ...change.style } : c,
      );
    case "remove":
      return list.filter((c) => c.id !== change.id);
    case "order":
      return orderedBy(list, change.ids);
  }
}

// What every level shares: each change is shown at once and saved in the background, so nothing waits for the server and
// the admin can keep adding, renaming and moving. The saves reach the server in the order they were made, so a category
// created a moment ago can already be renamed or moved. If one fails, even when the server cannot be reached, the list
// goes back to what the server has and a notice says so. Reordering is within the level, by dragging the grip or with
// the up and down arrow keys.
export function useLevel<T extends AdminCategory>(
  parentId: string | null,
  categories: T[],
) {
  const save = useSave();
  const [, startTransition] = useTransition();
  const [shown, change] = useOptimistic<T[], Change<T>>(
    categories,
    applyChange,
  );
  const [armed, setArmed] = useState<string | null>(null);

  function run(optimistic: Change<T>, task: () => Promise<CatalogResult>) {
    startTransition(async () => {
      change(optimistic);
      await save(task);
    });
  }

  // The id is made here so the new category can be used before the server has it.
  function add(name: string) {
    const id = crypto.randomUUID();
    // The slug is the server's. The icon and color are the database defaults (a subcategory has none to show).
    const category = {
      id,
      slug: "",
      name,
      icon: "tag",
      accent: "sky",
      products: 0,
      children: [],
    } as unknown as T;
    run({ kind: "add", category }, () => createCategory(name, parentId, id));
  }

  function move(from: number, to: number) {
    const ids = shown.map((c) => c.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    run({ kind: "order", ids }, () => reorderCategories(parentId, ids));
  }

  const drag = useReorderDrag({
    ids: shown.map((c) => c.id),
    onMove: move,
  });

  const names = (category: AdminCategory) =>
    shown
      .filter((other) => other.id !== category.id)
      .map((other) => other.name);

  return { shown, armed, setArmed, run, add, drag, names };
}

// The row of a dragged item while it follows the pointer, and the bar that shows on which side of the item under it
// the dragged one will land: the same look as the photos and variants of a product.
export function dragLook(drag: ReturnType<typeof useReorderDrag>, id: string) {
  const side = drag.dropSide(id);
  return {
    style: drag.liftStyle(id),
    className: drag.dragging === id ? "bg-white shadow-hard-sm" : "",
    bar: side && (
      <span
        aria-hidden="true"
        data-drop-side={side}
        className={`pointer-events-none absolute inset-x-0 z-10 h-1 rounded-full bg-blue ${
          side === "before" ? "top-0" : "bottom-0"
        }`}
      />
    ),
  };
}

export function Delete({
  noun,
  name,
  blocked,
  armed,
  onArm,
  onDisarm,
  onConfirm,
}: {
  noun: "categoría" | "subcategoría";
  name: string;
  blocked: boolean;
  armed: boolean;
  onArm: () => void;
  onDisarm: () => void;
  onConfirm: () => void;
}) {
  const lines = blocked
    ? [
        `No se puede borrar: tiene ${noun === "categoría" ? "subcategorías o productos" : "productos"}.`,
      ]
    : armed
      ? [`Tocá de nuevo para borrar la ${noun}.`]
      : [`Borra la ${noun}. No se puede deshacer.`];
  return (
    <ActionHint lines={lines}>
      {/* aria-disabled keeps the button focusable, so the hint says why it does nothing. */}
      <button
        type="button"
        aria-disabled={blocked || undefined}
        aria-label={
          armed
            ? `Confirmar el borrado de ${name}`
            : `Borrar la ${noun} ${name}`
        }
        onClick={() => {
          if (blocked) return;
          if (armed) onConfirm();
          else onArm();
        }}
        onBlur={onDisarm}
        className={`flex size-11 flex-none items-center justify-center rounded-md border-2 aria-disabled:opacity-40 ${
          armed
            ? "border-error bg-error text-white"
            : "border-transparent text-navy hover:bg-surface aria-disabled:hover:bg-transparent"
        } ${focus}`}
      >
        <Trash2 aria-hidden="true" className="size-5" />
      </button>
    </ActionHint>
  );
}
