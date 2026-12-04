"use client";

import { Plus } from "lucide-react";
import { useId, useRef, useState } from "react";

import { categoryNameError } from "../../nameError";

const focus = "focus-ring";

// The last row of a level: a button that turns into a field for the name of the next one. Enter adds it at once and
// keeps the field for the one after, Escape or Cancelar closes it. `siblings` are the names the level already has.
export function AddNameRow({
  label,
  inputLabel,
  siblings,
  onAdd,
  className,
  indent,
}: {
  // The button: "Agregar subcategoría".
  label: string;
  inputLabel: string;
  siblings: string[];
  // Shows the new category and saves it in the background.
  onAdd: (name: string) => void;
  // The look of the button row: the one of a category is tinted.
  className: string;
  // The padding that lines the row up with the names of its level.
  indent: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);

  function close() {
    setOpen(false);
    setName("");
    setError(null);
  }

  function submit() {
    const problem = categoryNameError(name, siblings);
    setError(problem);
    if (problem) return;
    onAdd(name.trim());
    setName("");
    input.current?.focus();
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex min-h-13 w-full items-center gap-2.5 text-left font-bold ${indent} ${className} ${focus}`}
      >
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-sm border-2 border-dashed border-current bg-white/60"
        >
          <Plus className="size-4" strokeWidth={2.5} />
        </span>
        {label}
      </button>
    );
  }

  return (
    <div className={`flex flex-wrap items-start gap-2 py-2 ${indent}`}>
      <div className="flex min-w-48 flex-1 flex-col gap-1 sm:max-w-sm">
        <input
          ref={input}
          autoFocus
          aria-label={inputLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              submit();
            }
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
          }}
          className={`h-11 w-full rounded-md border-2 bg-white px-3 text-body ${focus} ${
            error ? "border-error" : "border-navy"
          }`}
        />
        {error && (
          <p id={errorId} className="text-small font-semibold text-error">
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        disabled={!name.trim()}
        onClick={submit}
        className={`h-11 rounded-md border-2 border-navy bg-navy px-4 font-bold text-white disabled:cursor-not-allowed disabled:border-dashed disabled:border-line disabled:bg-agotado-bg disabled:text-muted ${focus}`}
      >
        Agregar
      </button>
      <button
        type="button"
        onClick={close}
        className={`h-11 rounded-md px-3 font-semibold text-navy transition-colors hover:text-blue ${focus}`}
      >
        Cancelar
      </button>
    </div>
  );
}
