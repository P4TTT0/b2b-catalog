"use client";

import { ReorderGrip } from "@/ui/ReorderGrip";

import { InlineNameField } from "../../InlineNameField";
import { categoryNameError } from "../../nameError";
import { deleteCategory, renameCategory } from "./actions";
import { AddNameRow } from "./AddNameRow";
import type { AdminCategory, AdminCategoryNode } from "./adminCategories";
import { plural } from "./plural";
import { Delete, dragLook, useLevel } from "./treeLevel";

// The subcategories of the open category, with the row to add another.
export function Subcategories({
  parent,
  subcategories,
}: {
  parent: AdminCategoryNode;
  subcategories: AdminCategory[];
}) {
  const level = useLevel(parent.id, subcategories);
  const { shown, armed, setArmed, run, add, drag } = level;

  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {drag.announcement}
      </p>
      <ul className="border-t border-divider bg-surface/50">
        {shown.map((sub) => {
          const look = dragLook(drag, sub.id);
          return (
            <li
              key={sub.id}
              {...drag.itemProps(sub.id)}
              style={look.style}
              className={`relative border-t border-divider first:border-t-0 ${look.className}`}
            >
              {look.bar}
              <div className="flex items-center gap-1 py-2 pr-3 pl-6 sm:pl-14">
                <ReorderGrip
                  label={`Mover la subcategoría ${sub.name}`}
                  {...drag.gripProps(sub.id)}
                />
                <div className="min-w-48 flex-1">
                  <InlineNameField
                    label={`Nombre de la subcategoría ${sub.name}`}
                    value={sub.name}
                    validate={(name) =>
                      categoryNameError(name, level.names(sub))
                    }
                    onRename={(name) =>
                      run({ kind: "rename", id: sub.id, name }, () =>
                        renameCategory(sub.id, name),
                      )
                    }
                  />
                </div>
                <span className="text-small whitespace-nowrap text-muted tabular-nums">
                  {plural(sub.products, "producto", "productos")}
                </span>
                <Delete
                  noun="subcategoría"
                  name={sub.name}
                  blocked={sub.products > 0}
                  armed={armed === sub.id}
                  onArm={() => setArmed(sub.id)}
                  onDisarm={() => setArmed(null)}
                  onConfirm={() => {
                    setArmed(null);
                    run({ kind: "remove", id: sub.id }, () =>
                      deleteCategory(sub.id),
                    );
                  }}
                />
              </div>
            </li>
          );
        })}
        <li className="border-t border-divider">
          <AddNameRow
            label="Agregar subcategoría"
            inputLabel={`Nombre de la nueva subcategoría de ${parent.name}`}
            siblings={shown.map((sub) => sub.name)}
            onAdd={add}
            className="text-blue"
            indent="pr-3 pl-6 sm:pl-[6.25rem]"
          />
        </li>
      </ul>
    </>
  );
}
