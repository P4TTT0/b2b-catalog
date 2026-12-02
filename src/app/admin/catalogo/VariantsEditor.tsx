"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId, useOptimistic, useState, useTransition } from "react";

import { ActionHint } from "@/ui/ActionHint";
import { ReorderGrip } from "@/ui/ReorderGrip";
import { useReorderDrag } from "@/ui/useReorderDrag";

import { InlineNameField } from "../InlineNameField";
import { variantNameError } from "../nameError";
import type { CatalogResult } from "./actions";
import { orderedBy } from "./completeOrder";
import { SoldOutSwitch } from "./ProductTable";
import { useSave } from "./useSave";
import {
  addVariant,
  deleteVariant,
  renameVariant,
  reorderVariants,
  setVariantSoldOut,
} from "./variantActions";

const focus = "focus-ring";

export type Variant = { id: string; name: string; soldOut: boolean };

type Change =
  | { kind: "rename"; id: string; name: string }
  | { kind: "soldOut"; id: string; soldOut: boolean }
  | { kind: "add"; variant: Variant }
  | { kind: "remove"; id: string }
  | { kind: "order"; ids: string[] };

function applyChange(variants: Variant[], change: Change) {
  switch (change.kind) {
    case "rename":
      return variants.map((v) =>
        v.id === change.id ? { ...v, name: change.name } : v,
      );
    case "soldOut":
      return variants.map((v) =>
        v.id === change.id ? { ...v, soldOut: change.soldOut } : v,
      );
    case "add":
      return [...variants, change.variant];
    case "remove":
      return variants.filter((v) => v.id !== change.id);
    case "order":
      return orderedBy(variants, change.ids);
  }
}

// The variants of a product (models or colors). Every change is shown at once and saved in the background, and nothing
// waits for the server: the admin can add, rename, reorder and delete one after another. The saves reach the server in
// the order they were made, so a variant added a moment ago can already be renamed or moved. If one fails, the list
// goes back to what the server has and a notice says so. They are reordered by dragging the grip (mouse or touch), or
// with the up and down arrow keys while it has the focus. Deleting is one click.
export function VariantsEditor({
  code,
  variants,
}: {
  code: string;
  variants: Variant[];
}) {
  const save = useSave();
  const [, startTransition] = useTransition();
  const [shown, change] = useOptimistic(variants, applyChange);
  const [adding, setAdding] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const addErrorId = useId();
  const switchId = useId();

  function run(optimistic: Change, task: () => Promise<CatalogResult>) {
    startTransition(async () => {
      change(optimistic);
      await save(task);
    });
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= shown.length || to === from) return;
    const ids = shown.map((v) => v.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    run({ kind: "order", ids }, () => reorderVariants(code, ids));
  }

  const { dragging, announcement, itemProps, gripProps, liftStyle, dropSide } =
    useReorderDrag({
      ids: shown.map((v) => v.id),
      onMove: move,
    });

  function add() {
    const name = adding.trim();
    const problem = variantNameError(
      name,
      shown.map((v) => v.name),
    );
    setAddError(problem);
    if (problem) return;
    // The field is free for the next one at once; a name that could not be saved comes back if it is still empty.
    const id = crypto.randomUUID();
    setAdding("");
    const saving = save(() => addVariant(code, name, id));
    // Outside the transition: a state update inside it would keep the new variant on screen after a failure.
    void saving.then((result) => {
      if (!result.ok)
        startTransition(() => setAdding((typed) => typed || name));
    });
    startTransition(async () => {
      change({ kind: "add", variant: { id, name, soldOut: false } });
      await saving;
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {shown.length > 0 && (
        <ul className="flex flex-col gap-2">
          {shown.map((variant) => {
            const side = dropSide(variant.id);
            return (
              <li
                key={variant.id}
                {...itemProps(variant.id)}
                style={liftStyle(variant.id)}
                className={`relative flex items-start gap-1 rounded-md ${
                  dragging === variant.id ? "bg-white shadow-hard-sm" : ""
                }`}
              >
                {side && (
                  <span
                    aria-hidden="true"
                    data-drop-side={side}
                    className={`absolute inset-x-0 h-1 rounded-full bg-blue ${
                      side === "before" ? "-top-1.5" : "-bottom-1.5"
                    }`}
                  />
                )}
                <ReorderGrip
                  label={`Mover la variante ${variant.name}`}
                  {...gripProps(variant.id)}
                />
                <InlineNameField
                  label={`Nombre de la variante ${variant.name}`}
                  value={variant.name}
                  validate={(name) =>
                    variantNameError(
                      name,
                      shown.filter((v) => v !== variant).map((v) => v.name),
                    )
                  }
                  onRename={(name) =>
                    run({ kind: "rename", id: variant.id, name }, () =>
                      renameVariant(variant.id, name),
                    )
                  }
                />
                <div className="flex flex-none items-center">
                  <label
                    htmlFor={`${switchId}-${variant.id}`}
                    className="cursor-pointer text-small font-bold text-navy"
                  >
                    Agotado
                  </label>
                  <SoldOutSwitch
                    id={`${switchId}-${variant.id}`}
                    code={variant.name}
                    checked={variant.soldOut}
                    onToggle={() =>
                      run(
                        {
                          kind: "soldOut",
                          id: variant.id,
                          soldOut: !variant.soldOut,
                        },
                        () => setVariantSoldOut(variant.id, !variant.soldOut),
                      )
                    }
                  />
                </div>
                <ActionHint
                  lines={[
                    "Borra la variante y la saca de los carritos que la tengan. No se puede deshacer.",
                  ]}
                >
                  <button
                    type="button"
                    aria-label={`Borrar la variante ${variant.name}`}
                    onClick={() =>
                      run({ kind: "remove", id: variant.id }, () =>
                        deleteVariant(variant.id),
                      )
                    }
                    className={`flex size-11 flex-none items-center justify-center rounded-md border-2 border-transparent text-navy hover:bg-surface ${focus}`}
                  >
                    <Trash2 aria-hidden="true" className="size-5" />
                  </button>
                </ActionHint>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <input
            aria-label="Nombre de la nueva variante"
            aria-invalid={addError ? true : undefined}
            aria-describedby={addError ? addErrorId : undefined}
            autoComplete="off"
            placeholder="Nueva variante: modelo o color"
            value={adding}
            onChange={(event) => {
              setAdding(event.target.value);
              setAddError(null);
            }}
            onKeyDown={(event) => {
              // Inside the product's form, Enter would save the whole form.
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
            className={`h-11 w-full rounded-md border-2 bg-white px-3 text-body placeholder:text-muted ${focus} ${
              addError ? "border-error" : "border-navy"
            }`}
          />
          {addError && (
            <p id={addErrorId} className="text-small font-semibold text-error">
              {addError}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={!adding.trim()}
          onClick={add}
          className={`flex min-h-11 flex-none items-center gap-1.5 rounded-md border-2 px-3 font-bold text-navy hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 ${focus}`}
        >
          <Plus aria-hidden="true" className="size-5" />
          Agregar
        </button>
      </div>
    </div>
  );
}
