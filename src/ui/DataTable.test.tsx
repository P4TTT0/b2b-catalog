import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { DataTable, type Column } from "./DataTable";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

type Client = { id: string; name: string; city: string; minimum: number };

const clients: Client[] = [
  { id: "1", name: "Beta", city: "Salta", minimum: 200 },
  { id: "2", name: "Álamo", city: "Jujuy", minimum: 50 },
  { id: "3", name: "Cima", city: "Tucumán", minimum: 1000 },
];

const columns: Column<Client>[] = [
  {
    id: "name",
    header: "Cliente",
    cell: (row) => row.name,
    sortBy: (row) => row.name,
    width: 200,
  },
  { id: "city", header: "Ciudad", cell: (row) => row.city },
  {
    id: "minimum",
    header: "Mínimo",
    cell: (row) => row.minimum,
    align: "right",
    width: 120,
    sortBy: (row) => row.minimum,
  },
  {
    id: "actions",
    header: "Acciones",
    cell: () => "…",
    align: "center",
    width: 90,
    fixed: true,
  },
];

const KEY = "datatable:clients:widths";

function show(rows = clients) {
  return render(
    <DataTable
      id="clients"
      label="Clientes"
      columns={columns}
      rows={rows}
      rowId={(row) => row.id}
      empty={<p>No hay clientes.</p>}
    />,
  );
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]!.textContent);

const header = (text: string) =>
  screen.getByRole("columnheader", { name: text });

const widths = () =>
  Array.from(document.querySelectorAll("col")).map((col) => col.style.width);

// jsdom has no layout: report the width the <col> asks for, as a browser would render it.
beforeEach(() => {
  localStorage.clear();
  push.mockReset();
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      const th = this as HTMLTableCellElement;
      const col = th.closest("table")?.querySelectorAll("col")[th.cellIndex];
      return parseInt(col?.style.width ?? "") || 300;
    },
  );
});
afterEach(() => vi.restoreAllMocks());

const resizer = (name: string) =>
  screen.getByRole("separator", { name: `Cambiar ancho de ${name}` });

test("it shows each column header and aligns header and cells", () => {
  show();

  expect(screen.getAllByRole("columnheader")).toHaveLength(4);
  expect(header("Mínimo").className).toContain("text-right");
  expect(screen.getByRole("cell", { name: "200" }).className).toContain(
    "text-right",
  );
  expect(header("Acciones").className).toContain("text-center");
  expect(screen.getByRole("cell", { name: "Salta" }).className).toContain(
    "text-left",
  );
});

test("clicking a sortable header sorts ascending, then descending, then back to the given order", () => {
  show();
  const th = header("Cliente");
  const button = within(th).getByRole("button");

  expect(th.getAttribute("aria-sort")).toBe("none");

  fireEvent.click(button);
  expect(names()).toEqual(["Álamo", "Beta", "Cima"]);
  expect(th.getAttribute("aria-sort")).toBe("ascending");

  fireEvent.click(button);
  expect(names()).toEqual(["Cima", "Beta", "Álamo"]);
  expect(th.getAttribute("aria-sort")).toBe("descending");

  fireEvent.click(button);
  expect(names()).toEqual(["Beta", "Álamo", "Cima"]);
  expect(th.getAttribute("aria-sort")).toBe("none");
});

test("numbers sort by value, not as text", () => {
  show();

  fireEvent.click(screen.getByRole("button", { name: /Mínimo/ }));

  expect(names()).toEqual(["Álamo", "Beta", "Cima"]);
});

test("a header without sortBy is not a button and has no aria-sort", () => {
  show();
  const th = header("Ciudad");

  expect(within(th).queryByRole("button")).toBeNull();
  expect(th.hasAttribute("aria-sort")).toBe(false);
});

test("it shows the empty state instead of the table", () => {
  show([]);

  expect(screen.getByText("No hay clientes.")).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

test("the arrow keys resize a column, never below its minimum, and the width is saved", () => {
  show();
  const handle = resizer("Mínimo");

  fireEvent.keyDown(handle, { key: "ArrowRight" });
  expect(widths()).toEqual(["200px", "", "136px", "90px"]);
  expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ minimum: 136 });

  for (let i = 0; i < 5; i++) fireEvent.keyDown(handle, { key: "ArrowLeft" });
  expect(widths()[2]).toBe("80px");
  expect(handle.getAttribute("aria-valuenow")).toBe("80");
});

test("double click on the resizer goes back to the default width", () => {
  localStorage.setItem(KEY, JSON.stringify({ name: 300 }));
  show();
  fireEvent.doubleClick(resizer("Cliente"));

  expect(widths()[0]).toBe("200px");
  expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({});
});

test("it restores the saved widths, except for the column that takes the rest", () => {
  localStorage.setItem(KEY, JSON.stringify({ name: 320, city: 150 }));

  show();

  expect(widths()).toEqual(["320px", "", "120px", "90px"]);
});

test("a saved width below the minimum is raised to it", () => {
  localStorage.setItem(KEY, JSON.stringify({ name: 10 }));

  show();

  expect(widths()[0]).toBe("80px");
});

test("it ignores saved widths that are not valid", () => {
  localStorage.setItem(KEY, "{not json");
  const first = show();
  expect(widths()).toEqual(["200px", "", "120px", "90px"]);
  first.unmount();

  localStorage.setItem(KEY, JSON.stringify({ name: "wide", gone: 500 }));
  show();
  expect(widths()).toEqual(["200px", "", "120px", "90px"]);
});

test("a fixed column and the column that takes the rest have no resizer", () => {
  show();

  expect(screen.getAllByRole("separator")).toHaveLength(2);
  expect(
    screen.queryByRole("separator", { name: "Cambiar ancho de Acciones" }),
  ).toBeNull();
  expect(
    screen.queryByRole("separator", { name: "Cambiar ancho de Ciudad" }),
  ).toBeNull();
});

const press = (name: string, x: number, init = {}) =>
  fireEvent.pointerDown(resizer(name), {
    clientX: x,
    button: 0,
    pointerType: "mouse",
    ...init,
  });

test("dragging a resizer changes the width live and saves it when released", () => {
  show();

  press("Mínimo", 500);
  fireEvent.pointerMove(resizer("Mínimo"), { clientX: 540 });
  expect(widths()[2]).toBe("160px");
  expect(localStorage.getItem(KEY)).toBeNull();

  fireEvent.pointerUp(resizer("Mínimo"), { clientX: 540 });
  expect(widths()[2]).toBe("160px");
  expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ minimum: 160 });
});

test("a press without movement saves nothing", () => {
  show();

  press("Mínimo", 500);
  fireEvent.pointerMove(resizer("Mínimo"), { clientX: 502 });
  fireEvent.pointerUp(resizer("Mínimo"), { clientX: 502 });

  expect(localStorage.getItem(KEY)).toBeNull();
});

test("the right button does not start a drag", () => {
  show();

  press("Mínimo", 500, { button: 2 });
  fireEvent.pointerMove(resizer("Mínimo"), { clientX: 560 });
  fireEvent.pointerUp(resizer("Mínimo"), { clientX: 560 });

  expect(widths()[2]).toBe("120px");
  expect(localStorage.getItem(KEY)).toBeNull();
});

test("a cancelled drag goes back to the saved width", () => {
  show();

  press("Mínimo", 500);
  fireEvent.pointerMove(resizer("Mínimo"), { clientX: 560 });
  fireEvent.pointerCancel(resizer("Mínimo"));

  expect(widths()[2]).toBe("120px");
  expect(localStorage.getItem(KEY)).toBeNull();
});

const serverColumns: Column<Client>[] = [
  { id: "name", header: "Cliente", cell: (row) => row.name, sortable: true },
  { id: "city", header: "Ciudad", cell: (row) => row.city },
];

// The caller builds the addresses: here a sort is just "?orden=<id>" or "?orden=-<id>".
const sortHref = (
  _columnId: string,
  next?: { id: string; descending: boolean },
) =>
  next ? `/sorted?orden=${next.descending ? "-" : ""}${next.id}` : "/sorted";

function showServer(
  props: Partial<Parameters<typeof DataTable<Client>>[0]> = {},
) {
  return render(
    <DataTable
      id="clients"
      label="Clientes"
      columns={serverColumns}
      rows={clients}
      rowId={(row) => row.id}
      empty={<p>No hay clientes.</p>}
      sortHref={sortHref}
      {...props}
    />,
  );
}

test("server sort leaves the rows as they come and goes to the address the caller builds", () => {
  showServer();
  const button = within(header("Cliente")).getByRole("button");

  expect(names()).toEqual(["Beta", "Álamo", "Cima"]);
  expect(header("Cliente").getAttribute("aria-sort")).toBe("none");
  expect(within(header("Ciudad")).queryByRole("button")).toBeNull();

  fireEvent.click(button);
  expect(push).toHaveBeenLastCalledWith("/sorted?orden=name", {
    scroll: false,
  });
});

test("server sort shows the order it is given and goes ascending, descending, none", () => {
  const first = showServer({ sort: { id: "name", descending: false } });
  expect(header("Cliente").getAttribute("aria-sort")).toBe("ascending");
  fireEvent.click(within(header("Cliente")).getByRole("button"));
  expect(push).toHaveBeenLastCalledWith("/sorted?orden=-name", {
    scroll: false,
  });
  first.unmount();

  const second = showServer({ sort: { id: "name", descending: true } });
  expect(header("Cliente").getAttribute("aria-sort")).toBe("descending");
  fireEvent.click(within(header("Cliente")).getByRole("button"));
  expect(push).toHaveBeenLastCalledWith("/sorted", { scroll: false });
  second.unmount();

  showServer({ sort: { id: "city", descending: false } });
  expect(header("Cliente").getAttribute("aria-sort")).toBe("none");
});

test("a sort goes through navigate when it is given", () => {
  const navigate = vi.fn();
  showServer({ navigate });

  fireEvent.click(within(header("Cliente")).getByRole("button"));

  expect(navigate).toHaveBeenCalledWith("/sorted?orden=name");
  expect(push).not.toHaveBeenCalled();
});

test("without a selection prop there is no checkbox column", () => {
  showServer();

  expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  expect(screen.getAllByRole("columnheader")).toHaveLength(2);
});

test("selection: a row checkbox toggles it, the header one selects all and clears, and is mixed in between", () => {
  const onChange = vi.fn();
  const view = (selected: string[]) =>
    showServer({
      selection: {
        selected: new Set(selected),
        onChange,
        label: (row) => `Elegir ${row.name}`,
        allLabel: "Elegir todos",
      },
    });

  const first = view(["1"]);
  const all = screen.getByRole("checkbox", {
    name: "Elegir todos",
  }) as HTMLInputElement;
  expect(all.indeterminate).toBe(true);
  expect(all.checked).toBe(false);
  expect(
    (screen.getByRole("checkbox", { name: "Elegir Beta" }) as HTMLInputElement)
      .checked,
  ).toBe(true);

  fireEvent.click(screen.getByRole("checkbox", { name: "Elegir Cima" }));
  expect(onChange).toHaveBeenLastCalledWith(new Set(["1", "3"]));
  fireEvent.click(screen.getByRole("checkbox", { name: "Elegir Beta" }));
  expect(onChange).toHaveBeenLastCalledWith(new Set());

  fireEvent.click(all);
  expect(onChange).toHaveBeenLastCalledWith(new Set(["1", "2", "3"]));
  first.unmount();

  view(["1", "2", "3"]);
  const full = screen.getByRole("checkbox", {
    name: "Elegir todos",
  }) as HTMLInputElement;
  expect(full.checked).toBe(true);
  fireEvent.click(full);
  expect(onChange).toHaveBeenLastCalledWith(new Set());
});

test("a click on a row goes to its address, but not when it hits a control", () => {
  const navigate = vi.fn();
  showServer({
    navigate,
    rowHref: (row) => `/admin/clientes?cliente=${row.id}`,
    columns: [
      {
        id: "name",
        header: "Cliente",
        cell: (row) => (
          <>
            <a href="#x">{row.name}</a>
            <button type="button">Acción</button>
            <span>texto {row.id}</span>
          </>
        ),
      },
    ],
  });

  fireEvent.click(screen.getByText("texto 2"));
  expect(navigate).toHaveBeenCalledWith("/admin/clientes?cliente=2");

  navigate.mockReset();
  fireEvent.click(screen.getByText("Álamo"));
  fireEvent.click(screen.getAllByRole("button", { name: "Acción" })[0]!);
  expect(navigate).not.toHaveBeenCalled();
});

test("rows are not clickable without rowHref", () => {
  const navigate = vi.fn();
  showServer({ navigate });

  fireEvent.click(screen.getByText("Beta"));

  expect(navigate).not.toHaveBeenCalled();
});

test("the selected row is marked and the row class is applied", () => {
  showServer({
    selectedRowId: "2",
    rowClassName: (row) => (row.id === "3" ? "ticked" : ""),
  });

  const rows = screen.getAllByRole("row").slice(1);
  expect(rows[1]!.getAttribute("aria-selected")).toBe("true");
  expect(rows[1]!.className).toContain("outline-blue");
  expect(rows[0]!.hasAttribute("aria-selected")).toBe(false);
  expect(rows[2]!.className).toContain("ticked");
});

test("only a row that opens something gets the hover tint", () => {
  const view = showServer({ rowHref: (row) => `/x/${row.id}` });
  expect(screen.getAllByRole("row")[1]!.className).toContain(
    "hover:bg-surface",
  );
  view.unmount();

  showServer();
  expect(screen.getAllByRole("row")[1]!.className).not.toContain("hover:");
});

const cityOptions = [
  { value: "salta", label: "Salta" },
  { value: "jujuy", label: "Jujuy" },
];

// The caller owns the filter state: here it is a plain value the test passes in and a spy that hears the changes.
function showFiltered(
  filters: {
    name?: Partial<Extract<Column<Client>["filter"], { type: "text" }>>;
    city?: Partial<Extract<Column<Client>["filter"], { type: "options" }>>;
  } = {},
  rows = clients,
) {
  const onName = vi.fn();
  const onCity = vi.fn();
  const filtered: Column<Client>[] = [
    {
      ...serverColumns[0]!,
      filter: {
        type: "text",
        label: "Buscar cliente",
        value: "",
        normalize: (typed) => typed.trim(),
        onChange: onName,
        ...filters.name,
      },
    },
    {
      id: "city",
      header: "Ciudad",
      cell: (row) => row.city,
      filter: {
        type: "options",
        label: "Ciudad",
        options: cityOptions,
        value: undefined,
        onChange: onCity,
        ...filters.city,
      },
    },
  ];
  render(
    <DataTable
      id="clients"
      label="Clientes"
      columns={filtered}
      rows={rows}
      rowId={(row) => row.id}
      empty={<p>No hay clientes.</p>}
      sortHref={sortHref}
    />,
  );
  return { onName, onCity };
}

test("a text filter reports what is typed a moment after the last key, once", () => {
  vi.useFakeTimers();
  try {
    const { onName } = showFiltered();
    const input = within(header("Cliente")).getByRole("searchbox", {
      name: "Buscar cliente",
    });

    fireEvent.change(input, { target: { value: " al" } });
    fireEvent.change(input, { target: { value: " alamo " } });
    act(() => vi.advanceTimersByTime(299));
    expect(onName).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));

    expect(onName).toHaveBeenCalledTimes(1);
    expect(onName).toHaveBeenCalledWith("alamo");
  } finally {
    vi.useRealTimers();
  }
});

test("a text filter shows its value and clears with its button", () => {
  vi.useFakeTimers();
  try {
    const { onName } = showFiltered({ name: { value: "alamo" } });
    const input = within(header("Cliente")).getByRole<HTMLInputElement>(
      "searchbox",
    );
    expect(input.value).toBe("alamo");

    fireEvent.click(
      within(header("Cliente")).getByRole("button", {
        name: "Borrar la búsqueda",
      }),
    );
    act(() => vi.advanceTimersByTime(300));

    expect(onName).toHaveBeenCalledWith("");
  } finally {
    vi.useRealTimers();
  }
});

test("an options filter says it is off, opens its list and reports the choice", () => {
  const { onCity } = showFiltered();
  const button = within(header("Ciudad")).getByRole("button", {
    name: "Ciudad: Todos",
  });

  fireEvent.click(button);
  expect(
    screen.getAllByRole("option").map((option) => option.textContent),
  ).toEqual(["Salta", "Jujuy"]);
  fireEvent.click(screen.getByRole("option", { name: "Jujuy" }));

  expect(onCity).toHaveBeenCalledWith("jujuy");
});

test("an options filter shows the active choice and a button clears it", () => {
  const { onCity } = showFiltered({ city: { value: "salta" } });

  const button = within(header("Ciudad")).getByRole("button", {
    name: "Ciudad: Salta",
  });
  expect(button.className).toContain("bg-navy");
  fireEvent.click(
    within(header("Ciudad")).getByRole("button", {
      name: "Quitar el filtro de Ciudad",
    }),
  );

  expect(onCity).toHaveBeenCalledWith(undefined);
});

test("the options list is used from the keyboard: arrows and Enter pick, and the focus is on its search", () => {
  const { onCity } = showFiltered();

  // A native button opens with Enter or Space, which the browser turns into a click.
  fireEvent.click(
    within(header("Ciudad")).getByRole("button", { name: "Ciudad: Todos" }),
  );
  const search = screen.getByPlaceholderText("Buscar…");
  fireEvent.keyDown(search, { key: "ArrowDown" });
  fireEvent.keyDown(search, { key: "Enter" });

  expect(onCity).toHaveBeenCalledWith("jujuy");
});

test("a filter neither sorts nor resizes", () => {
  const { onCity } = showFiltered();

  fireEvent.click(
    within(header("Ciudad")).getByRole("button", { name: "Ciudad: Todos" }),
  );
  fireEvent.click(screen.getByRole("option", { name: "Salta" }));
  fireEvent.click(within(header("Cliente")).getByRole("searchbox"));

  expect(onCity).toHaveBeenCalledTimes(1);
  expect(push).not.toHaveBeenCalled();
  expect(localStorage.getItem(KEY)).toBeNull();
  // The header still has its sort button, apart from the filters.
  expect(
    within(header("Cliente")).getByRole("button", { name: "Cliente" }),
  ).toBeTruthy();
});

test("with filters and no rows the header stays above the empty state", () => {
  const { onCity } = showFiltered({ city: { value: "salta" } }, []);

  screen.getByText("No hay clientes.");
  expect(screen.getByRole("table")).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.click(
    within(header("Ciudad")).getByRole("button", {
      name: "Quitar el filtro de Ciudad",
    }),
  );
  expect(onCity).toHaveBeenCalledWith(undefined);
});
