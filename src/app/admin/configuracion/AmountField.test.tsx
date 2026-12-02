import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test } from "vitest";

import { AmountField } from "./AmountField";

function Field({ initial }: { initial: string }) {
  const [digits, setDigits] = useState(initial);
  return (
    <AmountField
      label="Monto"
      name="amount"
      digits={digits}
      onChange={setDigits}
    />
  );
}

// What typing does in a browser: the value changes and the caret sits where the edit happened. A plain
// fireEvent.change would leave the caret at the end, and the native setter keeps React from skipping the event.
function edit(input: HTMLInputElement, value: string, caret: number) {
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!.call(input, value);
  input.setSelectionRange(caret, caret);
  fireEvent.input(input);
}

const field = () => screen.getByLabelText("Monto") as HTMLInputElement;

test("a digit typed in the middle keeps the caret right after it once the dots move", () => {
  render(<Field initial="130000" />);

  // "1|30.000" plus a 5.
  edit(field(), "1530.000", 2);

  expect(field().value).toBe("1.530.000");
  expect(field().selectionStart).toBe(3);
});

test("a digit deleted in the middle keeps the caret where it was", () => {
  render(<Field initial="1530000" />);

  // "1.5|30.000" with the 5 deleted.
  edit(field(), "1.30.000", 2);

  expect(field().value).toBe("130.000");
  expect(field().selectionStart).toBe(1);
});

test("the plain digits go in a hidden input and leading zeros are dropped", () => {
  const { container } = render(<Field initial="130000" />);

  edit(field(), "00130000", 8);

  expect(field().value).toBe("130.000");
  expect(
    (container.querySelector('input[name="amount"]') as HTMLInputElement).value,
  ).toBe("130000");
});
