"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

import { formatWholeNumber } from "@/catalog/price";
import { TextField } from "@/ui/TextField";

// Digits only: the minimum moves by hundreds or thousands, never by cents. Leading zeros are dropped.
function amountDigits(text: string) {
  return text.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
}

// Whole pesos with live thousands separators. It submits the plain integer through a hidden input, so the dots never
// reach the server.
export function AmountField({
  label,
  name,
  digits,
  onChange,
  error,
  help,
  adornment,
  disabled,
}: {
  label: string;
  name: string;
  digits: string;
  onChange: (digits: string) => void;
  error?: string;
  help?: ReactNode;
  adornment?: ReactNode;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  // Digits to the left of the caret: reformatting moves the dots, so the caret is placed by counting digits.
  const caretDigits = useRef<number | null>(null);

  useLayoutEffect(() => {
    const element = input.current;
    if (!element || caretDigits.current === null) return;
    let position = 0;
    let seen = 0;
    while (position < element.value.length && seen < caretDigits.current) {
      if (/\d/.test(element.value[position])) seen++;
      position++;
    }
    element.setSelectionRange(position, position);
    caretDigits.current = null;
  });

  return (
    <>
      <TextField
        ref={input}
        label={label}
        inputMode="numeric"
        autoComplete="off"
        value={digits ? formatWholeNumber(Number(digits)) : ""}
        onChange={(event) => {
          const { value, selectionStart } = event.target;
          caretDigits.current = (
            value.slice(0, selectionStart ?? value.length).match(/\d/g) ?? []
          ).length;
          onChange(amountDigits(value));
        }}
        leading="$"
        error={error}
        help={help}
        adornment={adornment}
        disabled={disabled}
      />
      <input type="hidden" name={name} value={digits} />
    </>
  );
}
