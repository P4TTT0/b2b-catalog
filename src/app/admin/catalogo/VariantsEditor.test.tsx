import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import {
  addVariant,
  deleteVariant,
  renameVariant,
  reorderVariants,
  setVariantSoldOut,
} from "./variantActions";
import { VariantsEditor } from "./VariantsEditor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./variantActions", () => ({
  addVariant: vi.fn(),
  renameVariant: vi.fn(),
  setVariantSoldOut: vi.fn(),
  deleteVariant: vi.fn(),
  reorderVariants: vi.fn(),
}));

// A save that is still running. Finished after the test: a pending action would hold back the rest of the file.
const running: (() => void)[] = [];
const hang = (action: {
  mockReturnValue: (
    value: Promise<{ ok: boolean; message: string }>,
  ) => unknown;
}) =>
  vi
    .mocked(action)
    .mockReturnValue(
      new Promise((resolve) =>
        running.push(() => resolve({ ok: true, message: "" })),
      ),
    );
afterEach(async () => {
  await act(async () => running.splice(0).forEach((finish) => finish()));
});

const variants = [
  { id: "a", name: "Rojo", soldOut: false },
  { id: "b", name: "Azul", soldOut: true },
  { id: "c", name: "Verde", soldOut: false },
];

const renderEditor = () =>
  render(
    <ActionHintProvider>
      <VariantsEditor code="41210" variants={variants} />
    </ActionHintProvider>,
  );

beforeEach(() => {
  vi.resetAllMocks();
  for (const action of [
    addVariant,
    renameVariant,
    setVariantSoldOut,
    deleteVariant,
    reorderVariants,
  ]) {
    vi.mocked(action).mockResolvedValue({ ok: true, message: "" });
  }
});

const newName = () =>
  screen.getByRole("textbox", { name: "Nombre de la nueva variante" });

test("lists the variants with their sold-out state", () => {
  renderEditor();

  expect(screen.getAllByRole("switch")).toHaveLength(3);
  expect(
    screen
      .getByRole("switch", { name: "Agotado Azul" })
      .getAttribute("aria-checked"),
  ).toBe("true");
});

test("a new variant is added with Enter, without submitting the form", async () => {
  const submit = vi.fn((event: { preventDefault: () => void }) =>
    event.preventDefault(),
  );
  render(
    <form onSubmit={submit}>
      <ActionHintProvider>
        <VariantsEditor code="41210" variants={variants} />
      </ActionHintProvider>
    </form>,
  );

  fireEvent.change(newName(), { target: { value: " Negro " } });
  await act(async () => {
    fireEvent.keyDown(newName(), { key: "Enter" });
  });

  expect(addVariant).toHaveBeenCalledWith(
    "41210",
    "Negro",
    expect.stringMatching(/^[0-9a-f-]{36}$/),
  );
  expect(submit).not.toHaveBeenCalled();
});

test("a repeated name shows an error and saves nothing", async () => {
  renderEditor();

  fireEvent.change(newName(), { target: { value: "Rojo" } });
  await act(async () => {
    fireEvent.keyDown(newName(), { key: "Enter" });
  });

  screen.getByText("Ya hay una variante con ese nombre.");
  expect(addVariant).not.toHaveBeenCalled();
});

test("renaming in place saves when the field is left", async () => {
  renderEditor();
  const field = screen.getByRole("textbox", {
    name: "Nombre de la variante Rojo",
  });

  fireEvent.change(field, { target: { value: "Bordó" } });
  await act(async () => {
    fireEvent.blur(field);
  });

  expect(renameVariant).toHaveBeenCalledWith("a", "Bordó");
});

test("renaming to a name that exists does not save", async () => {
  renderEditor();
  const field = screen.getByRole("textbox", {
    name: "Nombre de la variante Rojo",
  });

  fireEvent.change(field, { target: { value: "Azul" } });
  await act(async () => {
    fireEvent.blur(field);
  });

  screen.getByText("Ya hay una variante con ese nombre.");
  expect(renameVariant).not.toHaveBeenCalled();
});

test("each variant's switch has a visible Agotado label that works as a click target", async () => {
  renderEditor();

  const labels = screen.getAllByText("Agotado");
  expect(labels).toHaveLength(3);
  await act(async () => {
    fireEvent.click(labels[0]);
  });

  expect(setVariantSoldOut).toHaveBeenCalledWith("a", true);
});

test("the switch marks one variant sold out at once", async () => {
  renderEditor();

  await act(async () => {
    fireEvent.click(screen.getByRole("switch", { name: "Agotado Rojo" }));
  });

  expect(setVariantSoldOut).toHaveBeenCalledWith("a", true);
});

test("deleting is one click and the variant goes at once", async () => {
  hang(vi.mocked(deleteVariant));
  renderEditor();

  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Borrar la variante Rojo" }),
    );
  });

  expect(deleteVariant).toHaveBeenCalledWith("a");
  expect(screen.queryByRole("switch", { name: "Agotado Rojo" })).toBeNull();
});

test("nothing waits for the server: variants added in a row all show and save in order", async () => {
  hang(vi.mocked(addVariant));
  renderEditor();

  for (const name of ["Negro", "Gris", "Rosa"]) {
    fireEvent.change(newName(), { target: { value: name } });
    await act(async () => {
      fireEvent.keyDown(newName(), { key: "Enter" });
    });
  }

  expect(vi.mocked(addVariant).mock.calls.map((call) => call[1])).toEqual([
    "Negro",
    "Gris",
    "Rosa",
  ]);
  expect(screen.getAllByRole("switch")).toHaveLength(6);
  expect((newName() as HTMLInputElement).value).toBe("");
  const ids = vi.mocked(addVariant).mock.calls.map((call) => call[2]);
  expect(new Set(ids).size).toBe(3);
  expect(
    screen.getByRole("button", { name: "Agregar" }).hasAttribute("disabled"),
  ).toBe(true);
});

test("a variant that could not be saved goes away and its name comes back to the field", async () => {
  vi.mocked(addVariant).mockRejectedValue(new Error("offline"));
  renderEditor();

  fireEvent.change(newName(), { target: { value: "Negro" } });
  await act(async () => {
    fireEvent.keyDown(newName(), { key: "Enter" });
  });

  await vi.waitFor(() => expect(screen.getAllByRole("switch")).toHaveLength(3));
  expect((newName() as HTMLInputElement).value).toBe("Negro");
});

test("reordering while an earlier save is in flight still sends the last order", async () => {
  hang(vi.mocked(reorderVariants));
  renderEditor();
  const grip = () =>
    screen.getByRole("button", { name: "Mover la variante Rojo" });

  await act(async () => {
    fireEvent.keyDown(grip(), { key: "ArrowDown" });
  });
  await act(async () => {
    fireEvent.keyDown(grip(), { key: "ArrowDown" });
  });

  expect(reorderVariants).toHaveBeenLastCalledWith("41210", ["b", "c", "a"]);
});

test("the arrow keys on the grip reorder the variants", async () => {
  renderEditor();

  await act(async () => {
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Mover la variante Rojo" }),
      { key: "ArrowDown" },
    );
  });

  expect(reorderVariants).toHaveBeenCalledWith("41210", ["b", "a", "c"]);
});

test("the first variant cannot move up", async () => {
  renderEditor();

  await act(async () => {
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Mover la variante Rojo" }),
      { key: "ArrowUp" },
    );
  });

  expect(reorderVariants).not.toHaveBeenCalled();
});
