import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import type { Variant } from "./useVariantDraft";
import { VariantsEditor } from "./VariantsEditor";

const variants: Variant[] = [
  { id: "a", name: "Rojo", soldOut: false },
  { id: "b", name: "Azul", soldOut: true },
  { id: "c", name: "Verde", soldOut: false },
];
const onChange = vi.fn<(variants: Variant[]) => void>();
const sent = () => onChange.mock.calls[0][0];

const renderEditor = (list = variants, firstSoldOut = false) =>
  render(
    <ActionHintProvider>
      <VariantsEditor
        variants={list}
        firstSoldOut={firstSoldOut}
        onChange={onChange}
      />
    </ActionHintProvider>,
  );

beforeEach(() => onChange.mockReset());

const newName = () =>
  screen.getByRole("textbox", { name: "Nombre de la nueva variante" });
const add = (name: string) => {
  fireEvent.change(newName(), { target: { value: name } });
  fireEvent.keyDown(newName(), { key: "Enter" });
};

test("lists the variants with their sold-out state", () => {
  renderEditor();

  expect(screen.getAllByRole("switch")).toHaveLength(3);
  expect(
    screen
      .getByRole("switch", { name: "Agotado Azul" })
      .getAttribute("aria-checked"),
  ).toBe("true");
});

test("Enter adds a variant at the end, on sale, without submitting the form", () => {
  const submit = vi.fn((event: { preventDefault: () => void }) =>
    event.preventDefault(),
  );
  render(
    <form onSubmit={submit}>
      <ActionHintProvider>
        <VariantsEditor variants={variants} firstSoldOut onChange={onChange} />
      </ActionHintProvider>
    </form>,
  );

  add(" Negro ");

  expect(sent()).toEqual([
    ...variants,
    { id: expect.any(String), name: "Negro", soldOut: false },
  ]);
  expect((newName() as HTMLInputElement).value).toBe("");
  expect(submit).not.toHaveBeenCalled();
});

test("the first variant of a sold-out product starts sold out", () => {
  renderEditor([], true);

  add("Negro");

  expect(sent()[0].soldOut).toBe(true);
});

test("a repeated name shows an error and adds nothing", () => {
  renderEditor();

  add("Rojo");

  screen.getByText("Ya hay una variante con ese nombre.");
  expect(onChange).not.toHaveBeenCalled();
});

const rename = (name: string) => {
  const field = screen.getByRole("textbox", {
    name: "Nombre de la variante Rojo",
  });
  fireEvent.change(field, { target: { value: name } });
  fireEvent.blur(field);
};

test("renaming in place counts when the field is left", () => {
  renderEditor();

  rename("Bordó");

  expect(sent()[0]).toEqual({ id: "a", name: "Bordó", soldOut: false });
});

test("renaming to a name that exists is refused", () => {
  renderEditor();

  rename("Azul");

  screen.getByText("Ya hay una variante con ese nombre.");
  expect(onChange).not.toHaveBeenCalled();
});

test("each variant's switch explains itself in an Agotado hint instead of a label", async () => {
  renderEditor();

  expect(screen.queryByText("Agotado")).toBeNull();
  fireEvent.focus(screen.getByRole("switch", { name: "Agotado Rojo" }));

  expect((await screen.findByRole("tooltip")).textContent).toBe("Agotado");
});

test("the switch marks one variant sold out", () => {
  renderEditor();

  fireEvent.click(screen.getByRole("switch", { name: "Agotado Rojo" }));

  expect(sent().map((variant) => variant.soldOut)).toEqual([true, true, false]);
});

test("deleting is one click", () => {
  renderEditor();

  fireEvent.click(
    screen.getByRole("button", { name: "Borrar la variante Rojo" }),
  );

  expect(sent().map((variant) => variant.id)).toEqual(["b", "c"]);
});

test("the arrow keys on the grip reorder the variants, and the first one cannot move up", () => {
  renderEditor();
  const grip = screen.getByRole("button", { name: "Mover la variante Rojo" });

  fireEvent.keyDown(grip, { key: "ArrowUp" });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.keyDown(grip, { key: "ArrowDown" });

  expect(sent().map((variant) => variant.id)).toEqual(["b", "a", "c"]);
});
