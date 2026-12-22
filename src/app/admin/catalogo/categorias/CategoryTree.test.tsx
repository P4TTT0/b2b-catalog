import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import {
  createCategory,
  deleteCategory,
  renameCategory,
  reorderCategories,
  setCategoryStyle,
} from "./actions";
import type { AdminCategoryNode } from "./adminCategories";
import { CategoryTree } from "./CategoryTree";
import { ResultToaster } from "@/ui/ResultToast";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({
  createCategory: vi.fn(),
  renameCategory: vi.fn(),
  deleteCategory: vi.fn(),
  reorderCategories: vi.fn(),
  setCategoryStyle: vi.fn(),
}));

const category = (id: string, name: string, products = 0) => ({
  id,
  slug: id,
  name,
  products,
});

const style = { icon: "tag", accent: "sky" } as const;

const tree: AdminCategoryNode[] = [
  {
    ...category("esc", "Escolar", 5),
    ...style,
    children: [category("moc", "Mochilas", 5), category("lap", "Lápices")],
  },
  { ...category("ofi", "Oficina"), ...style, children: [] },
  { ...category("pap", "Papeles"), ...style, children: [] },
];

const renderTree = () => render(withProviders(<CategoryTree tree={tree} />));

const withProviders = (ui: React.ReactNode) => (
  <ActionHintProvider>{ui}</ActionHintProvider>
);

beforeEach(() => {
  vi.resetAllMocks();
  for (const action of [
    createCategory,
    renameCategory,
    deleteCategory,
    reorderCategories,
    setCategoryStyle,
  ]) {
    vi.mocked(action).mockResolvedValue({ ok: true, message: "" });
  }
});

test("shows the counts of each category, and the subcategories when it opens", () => {
  renderTree();

  screen.getByText("2 subcategorías · 5 productos");
  expect(screen.queryByDisplayValue("Mochilas")).toBeNull();

  fireEvent.click(
    screen.getByRole("button", { name: "Subcategorías de Escolar" }),
  );

  screen.getByDisplayValue("Mochilas");
  screen.getByText("5 productos");
});

test("renaming in place saves when the field is left", async () => {
  renderTree();
  const field = screen.getByRole("textbox", {
    name: "Nombre de la categoría Oficina",
  });

  fireEvent.change(field, { target: { value: "Oficina y librería" } });
  await act(async () => {
    fireEvent.blur(field);
  });

  expect(renameCategory).toHaveBeenCalledWith("ofi", "Oficina y librería");
});

test("picking an icon saves it", async () => {
  renderTree();

  fireEvent.click(screen.getByRole("button", { name: /^Ícono de Oficina/ }));
  await act(async () => {
    fireEvent.click(screen.getByRole("option", { name: "Portafolio" }));
  });

  expect(setCategoryStyle).toHaveBeenCalledWith("ofi", { icon: "briefcase" });
});

test("picking a color saves it", async () => {
  renderTree();

  fireEvent.click(screen.getByRole("button", { name: /^Color de Oficina/ }));
  await act(async () => {
    fireEvent.click(screen.getByRole("option", { name: "Violeta" }));
  });

  expect(setCategoryStyle).toHaveBeenCalledWith("ofi", { accent: "purple" });
});

test("subcategories have no icon or color to pick", () => {
  renderTree();
  fireEvent.click(
    screen.getByRole("button", { name: "Subcategorías de Escolar" }),
  );

  expect(screen.getAllByRole("button", { name: /^Ícono de/ })).toHaveLength(3);
});

test("a name another category of the level has is refused", async () => {
  renderTree();
  const field = screen.getByRole("textbox", {
    name: "Nombre de la categoría Oficina",
  });

  fireEvent.change(field, { target: { value: "Papeles" } });
  await act(async () => {
    fireEvent.blur(field);
  });

  screen.getByText("Ya hay una categoría con ese nombre.");
  expect(renameCategory).not.toHaveBeenCalled();
});

test("the arrow keys reorder within the level", async () => {
  renderTree();

  await act(async () => {
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Mover la categoría Escolar" }),
      { key: "ArrowDown" },
    );
  });

  expect(reorderCategories).toHaveBeenCalledWith(null, ["ofi", "esc", "pap"]);
});

test("a category with subcategories or products cannot be deleted", () => {
  renderTree();

  fireEvent.click(
    screen.getByRole("button", { name: "Borrar la categoría Escolar" }),
  );

  expect(
    screen.queryByRole("button", { name: "Confirmar el borrado de Escolar" }),
  ).toBeNull();
  expect(deleteCategory).not.toHaveBeenCalled();
});

test("an empty category is deleted with two clicks", async () => {
  renderTree();

  fireEvent.click(
    screen.getByRole("button", { name: "Borrar la categoría Oficina" }),
  );
  expect(deleteCategory).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar el borrado de Oficina" }),
    );
  });

  expect(deleteCategory).toHaveBeenCalledWith("ofi");
});

test("a subcategory with products cannot be deleted, an empty one takes two clicks", async () => {
  renderTree();
  fireEvent.click(
    screen.getByRole("button", { name: "Subcategorías de Escolar" }),
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Borrar la subcategoría Mochilas" }),
  );
  expect(
    screen.queryByRole("button", { name: "Confirmar el borrado de Mochilas" }),
  ).toBeNull();

  fireEvent.click(
    screen.getByRole("button", { name: "Borrar la subcategoría Lápices" }),
  );
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar el borrado de Lápices" }),
    );
  });
  expect(deleteCategory).toHaveBeenCalledWith("lap");
});

test("a subcategory is added inline under its category, and the field stays for the next", async () => {
  renderTree();
  fireEvent.click(
    screen.getByRole("button", { name: "Subcategorías de Oficina" }),
  );

  fireEvent.click(screen.getByRole("button", { name: "Agregar subcategoría" }));
  const field = screen.getByRole("textbox", {
    name: "Nombre de la nueva subcategoría de Oficina",
  });
  fireEvent.change(field, { target: { value: "Sellos" } });
  await act(async () => {
    fireEvent.keyDown(field, { key: "Enter" });
  });

  expect(createCategory).toHaveBeenCalledWith(
    "Sellos",
    "ofi",
    expect.stringMatching(/^[0-9a-f-]{36}$/),
  );
  expect((field as HTMLInputElement).value).toBe("");
});

test("a new category goes at the end of the tree, and a name the level has is refused", async () => {
  renderTree();

  fireEvent.click(screen.getByRole("button", { name: "Agregar categoría" }));
  const field = screen.getByRole("textbox", {
    name: "Nombre de la nueva categoría",
  });
  fireEvent.change(field, { target: { value: "Oficina" } });
  await act(async () => {
    fireEvent.keyDown(field, { key: "Enter" });
  });
  screen.getByText("Ya hay una categoría con ese nombre.");
  expect(createCategory).not.toHaveBeenCalled();

  fireEvent.change(field, { target: { value: "Cartucheras" } });
  await act(async () => {
    fireEvent.keyDown(field, { key: "Enter" });
  });
  expect(createCategory).toHaveBeenCalledWith(
    "Cartucheras",
    null,
    expect.stringMatching(/^[0-9a-f-]{36}$/),
  );
});

test("a new category shows at once, its field stays free, and it can be renamed before the server answers", async () => {
  let finish: () => void = () => {};
  vi.mocked(createCategory).mockReturnValue(
    new Promise((resolve) => {
      finish = () => resolve({ ok: true, message: "" });
    }),
  );
  renderTree();
  fireEvent.click(screen.getByRole("button", { name: "Agregar categoría" }));
  const field = screen.getByRole("textbox", {
    name: "Nombre de la nueva categoría",
  });

  fireEvent.change(field, { target: { value: "Cartucheras" } });
  await act(async () => {
    fireEvent.keyDown(field, { key: "Enter" });
  });

  const added = screen.getByRole("textbox", {
    name: "Nombre de la categoría Cartucheras",
  });
  expect((field as HTMLInputElement).value).toBe("");
  expect(screen.queryByText("Agregando…")).toBeNull();
  const id = vi.mocked(createCategory).mock.calls[0][2];

  fireEvent.change(added, { target: { value: "Cartucheras y estuches" } });
  await act(async () => {
    fireEvent.blur(added);
  });
  expect(renameCategory).toHaveBeenCalledWith(id, "Cartucheras y estuches");
  await act(async () => finish());
});

test("a category dragged with the pointer follows it and marks the side where it lands", async () => {
  renderTree();
  const row = (name: string) =>
    screen
      .getByRole("button", { name: `Mover la categoría ${name}` })
      .closest("li")!;
  const grip = (name: string) =>
    screen.getByRole("button", { name: `Mover la categoría ${name}` });
  // The lifted row is under the pointer, on top of the one it is dragged over.
  document.elementsFromPoint = vi.fn(() => [row("Escolar"), row("Papeles")]);

  await act(async () => {
    fireEvent.pointerDown(grip("Escolar"), {
      clientX: 0,
      clientY: 0,
      button: 0,
    });
    fireEvent.pointerMove(grip("Escolar"), { clientX: 3, clientY: 90 });
  });

  expect(row("Escolar").style.transform).toContain("translate(3px, 90px)");
  expect(
    row("Papeles")
      .querySelector("[data-drop-side]")
      ?.getAttribute("data-drop-side"),
  ).toBe("after");

  await act(async () => {
    fireEvent.pointerUp(grip("Escolar"), { clientX: 3, clientY: 90 });
  });
  expect(reorderCategories).toHaveBeenCalledWith(null, ["ofi", "pap", "esc"]);
  // @ts-expect-error jsdom does not implement it.
  delete document.elementsFromPoint;
});

test("a rename that cannot reach the server shows a notice and keeps the saved name", async () => {
  vi.mocked(renameCategory).mockRejectedValue(new TypeError("Failed to fetch"));
  render(
    withProviders(
      <>
        <ResultToaster />
        <CategoryTree tree={tree} />
      </>,
    ),
  );
  const field = screen.getByRole("textbox", {
    name: "Nombre de la categoría Oficina",
  });

  fireEvent.change(field, { target: { value: "Oficina y librería" } });
  await act(async () => {
    fireEvent.blur(field);
  });

  screen.getByText("No pudimos guardar. Revisá la conexión y probá de nuevo.");
  expect((field as HTMLInputElement).value).toBe("Oficina");
});

test("on a phone the names get room: a category's moves under its buttons, a subcategory's has no minimum width", () => {
  renderTree();
  fireEvent.click(
    screen.getByRole("button", { name: "Subcategorías de Escolar" }),
  );

  const category = screen
    .getByRole("textbox", { name: "Nombre de la categoría Escolar" })
    .closest(".order-last") as HTMLElement;
  expect(category.classList).toContain("w-full");
  expect(category.classList).toContain("sm:order-none");

  const subcategory = screen.getByRole("textbox", {
    name: "Nombre de la subcategoría Mochilas",
  });
  expect(subcategory.closest(".min-w-48")).toBeNull();
});
