"use client";

import { useId, useState } from "react";

const focus = "focus-ring";

// A name edited in place, in a list: Enter or leaving the field saves it, Escape gives it back. The text is the
// server's until the admin types, so a rename that failed rolls back to what is saved. Enter is taken here because
// the list may sit inside a form, where it would otherwise submit it.
export function InlineNameField({
  label,
  value,
  validate,
  onRename,
}: {
  // The accessible name of the input.
  label: string;
  value: string;
  // The error for a name, or null when it can be saved.
  validate: (name: string) => string | null;
  onRename: (name: string) => void;
}) {
  const errorId = useId();
  // Null while untouched.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function commit() {
    const name = (draft ?? value).trim();
    if (name === value) {
      setDraft(null);
      setError(null);
      return;
    }
    const problem = validate(name);
    setError(problem);
    if (problem) return;
    setDraft(null);
    onRename(name);
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <input
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        autoComplete="off"
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
          if (event.key === "Escape" && draft !== null) {
            event.stopPropagation();
            setDraft(null);
            setError(null);
          }
        }}
        className={`h-11 w-full min-w-0 rounded-md border-2 bg-white px-3 text-body ${focus} ${
          error ? "border-error" : "border-divider"
        }`}
      />
      {error && (
        <p id={errorId} className="text-small font-semibold text-error">
          {error}
        </p>
      )}
    </div>
  );
}
