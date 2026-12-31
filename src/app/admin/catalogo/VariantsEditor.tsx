"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";

import { ActionHint } from "@/ui/ActionHint";
import { ReorderGrip } from "@/ui/ReorderGrip";
import { useReorderDrag } from "@/ui/useReorderDrag";

import { InlineNameField } from "../InlineNameField";
import { variantNameError } from "../nameError";
import { SoldOutSwitch } from "./ProductTable";
import type { Variant } from "./useVariantDraft";

const focus = "focus-ring";

// The variants of a product (models or colors). Nothing is saved here: the panel does it with Guardar
// (useVariantDraft). They are reordered by dragging the grip (mouse or touch), or with the up and down arrow keys while
// it has the focus. Deleting is one click.
export function VariantsEditor({
  variants,
  firstSoldOut,
  onChange,
}: {
  variants: Variant[];
  // The product's own state, which its first variant takes: adding it must not put the product back on sale.
  firstSoldOut: boolean;
  onChange: (variants: Variant[]) => void;
}) {
  const [adding, setAdding] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const addErrorId = useId();

  const patch = (id: string, change: Partial<Variant>) =>
    onChange(variants.map((v) => (v.id === id ? { ...v, ...change } : v)));

  function move(from: number, to: number) {
    if (to < 0 || to >= variants.length || to === from) return;
    const list = [...variants];
    list.splice(to, 0, ...list.splice(from, 1));
    onChange(list);
  }

  const { dragging, announcement, itemProps, gripProps, liftStyle, dropSide } =
    useReorderDrag({
      ids: variants.map((v) => v.id),
      onMove: move,
    });

  function add() {
    const name = adding.trim();
    const problem = variantNameError(
      name,
      variants.map((v) => v.name),
    );
    setAddError(problem);
    if (problem) return;
    setAdding("");
    onChange([
      ...variants,
      {
        id: crypto.randomUUID(),
        name,
        soldOut: variants.length === 0 && firstSoldOut,
      },
    ]);
  }

  return (
    <div className="flex flex-col gap-3">
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {variants.length > 0 && (
        <ul className="flex flex-col gap-2">
          {variants.map((variant) => {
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
                      variants.filter((v) => v !== variant).map((v) => v.name),
                    )
                  }
                  onRename={(name) => patch(variant.id, { name })}
                />
                <ActionHint lines={["Agotado"]}>
                  <SoldOutSwitch
                    code={variant.name}
                    checked={variant.soldOut}
                    onToggle={() =>
                      patch(variant.id, { soldOut: !variant.soldOut })
                    }
                  />
                </ActionHint>
                <ActionHint
                  lines={[
                    "Al guardar, borra la variante y la saca de los carritos que la tengan.",
                  ]}
                >
                  <button
                    type="button"
                    aria-label={`Borrar la variante ${variant.name}`}
                    onClick={() =>
                      onChange(variants.filter((v) => v.id !== variant.id))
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
