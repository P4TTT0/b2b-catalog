"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";

import { ReorderGrip } from "@/ui/ReorderGrip";

import { InlineNameField } from "../../InlineNameField";
import { categoryNameError } from "../../nameError";
import { deleteCategory, renameCategory, setCategoryStyle } from "./actions";
import { AddNameRow } from "./AddNameRow";
import type { AdminCategoryNode } from "./adminCategories";
import { CategoryStyleFields } from "./CategoryStyleFields";
import { plural } from "./plural";
import { Subcategories } from "./Subcategories";
import { Delete, dragLook, focus, useLevel } from "./treeLevel";

// The categories and, inside the open one, its subcategories.
export function CategoryTree({ tree }: { tree: AdminCategoryNode[] }) {
  const level = useLevel(null, tree);
  const { shown, armed, setArmed, run, add, drag } = level;
  const [open, setOpen] = useState<string | null>(null);

  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {drag.announcement}
      </p>
      <ul>
        {shown.map((top) => {
          const expanded = open === top.id;
          const look = dragLook(drag, top.id);
          return (
            <li
              key={top.id}
              {...drag.itemProps(top.id)}
              style={look.style}
              className={`relative border-t border-divider first:border-t-0 ${
                expanded ? "bg-surface" : ""
              } ${look.className}`}
            >
              {look.bar}
              {/* On a phone the name and the count take a second line: beside the buttons they have no room. */}
              <div className="flex min-h-17 flex-wrap items-center gap-1 py-1.5 pr-3 pl-2 sm:flex-nowrap">
                <ReorderGrip
                  label={`Mover la categoría ${top.name}`}
                  {...drag.gripProps(top.id)}
                />
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-label={`Subcategorías de ${top.name}`}
                  onClick={() => setOpen(open === top.id ? null : top.id)}
                  className={`flex size-11 flex-none items-center justify-center rounded-md text-navy hover:bg-surface ${focus}`}
                >
                  <ChevronRight
                    aria-hidden="true"
                    className={`size-5 transition-transform duration-150 motion-reduce:transition-none ${
                      expanded ? "rotate-90" : ""
                    }`}
                  />
                </button>
                <CategoryStyleFields
                  name={top.name}
                  icon={top.icon}
                  accent={top.accent}
                  onChange={(style) =>
                    run({ kind: "style", id: top.id, style }, () =>
                      setCategoryStyle(top.id, style),
                    )
                  }
                />
                <div className="order-last flex w-full flex-wrap items-center gap-x-4 gap-y-1 pb-1 pl-2 sm:order-none sm:w-auto sm:min-w-0 sm:flex-1 sm:p-0">
                  <div className="min-w-48 flex-1">
                    <InlineNameField
                      label={`Nombre de la categoría ${top.name}`}
                      value={top.name}
                      validate={(name) =>
                        categoryNameError(name, level.names(top))
                      }
                      onRename={(name) =>
                        run({ kind: "rename", id: top.id, name }, () =>
                          renameCategory(top.id, name),
                        )
                      }
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-small whitespace-nowrap text-muted tabular-nums">
                      {plural(
                        top.children.length,
                        "subcategoría",
                        "subcategorías",
                      )}{" "}
                      · {plural(top.products, "producto", "productos")}
                    </span>
                  </div>
                </div>
                <div className="ml-auto sm:ml-0">
                  <Delete
                    noun="categoría"
                    name={top.name}
                    blocked={top.children.length > 0 || top.products > 0}
                    armed={armed === top.id}
                    onArm={() => setArmed(top.id)}
                    onDisarm={() => setArmed(null)}
                    onConfirm={() => {
                      setArmed(null);
                      run({ kind: "remove", id: top.id }, () =>
                        deleteCategory(top.id),
                      );
                    }}
                  />
                </div>
              </div>
              {expanded && (
                <Subcategories parent={top} subcategories={top.children} />
              )}
            </li>
          );
        })}
      </ul>
      <AddNameRow
        label="Agregar categoría"
        inputLabel="Nombre de la nueva categoría"
        siblings={shown.map((top) => top.name)}
        onAdd={add}
        className="border-t-2 bg-celeste/15 text-navy"
        indent="px-4 sm:px-6"
      />
    </>
  );
}
