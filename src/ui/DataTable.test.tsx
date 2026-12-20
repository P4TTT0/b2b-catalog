import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { DataTable, type Column } from "./DataTable";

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
