import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { Picker } from "./Picker";

const options = [
  { value: "lap", label: "LÁPICES", note: "ahora en Escritura" },
  { value: "biro", label: "BIROMES" },
  { value: "abr", label: "ABROCH.MIT" },
];

function renderPicker(onPick = vi.fn()) {
  render(
    <Picker label="Agregar rubro" options={options} onPick={onPick}>
      <button type="button">Abrir</button>
    </Picker>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
  return onPick;
}

const search = () => screen.getByPlaceholderText("Buscar…");

test("opens with the search focused and lists every option with its note", () => {
  renderPicker();

  expect(document.activeElement).toBe(search());
  expect(screen.getAllByRole("option")).toHaveLength(3);
  screen.getByText("ahora en Escritura");
});

test("the search ignores case and accents", () => {
  renderPicker();

  fireEvent.change(search(), { target: { value: "lapi" } });
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
    "LÁPICESahora en Escritura",
  ]);

  fireEvent.change(search(), { target: { value: "abroch.mit" } });
  screen.getByRole("option", { name: "ABROCH.MIT" });

  fireEvent.change(search(), { target: { value: "zzz" } });
  expect(screen.queryAllByRole("option")).toHaveLength(0);
  screen.getByText("No hay resultados.");
});

test("Enter picks the highlighted option and closes", () => {
  const onPick = renderPicker();

  fireEvent.change(search(), { target: { value: "biro" } });
  fireEvent.keyDown(search(), { key: "Enter" });

  expect(onPick).toHaveBeenCalledWith("biro");
  expect(screen.queryByPlaceholderText("Buscar…")).toBeNull();
});

test("the arrows move the highlight before Enter picks", () => {
  const onPick = renderPicker();

  fireEvent.keyDown(search(), { key: "ArrowDown" });
  fireEvent.keyDown(search(), { key: "Enter" });

  expect(onPick).toHaveBeenCalledWith("biro");
});

test("a click picks an option", () => {
  const onPick = renderPicker();

  fireEvent.click(screen.getByRole("option", { name: "ABROCH.MIT" }));

  expect(onPick).toHaveBeenCalledWith("abr");
});

test("Escape closes without picking and gives the focus back to the button", async () => {
  const onPick = renderPicker();

  fireEvent.keyDown(search(), { key: "Escape" });

  expect(onPick).not.toHaveBeenCalled();
  expect(screen.queryByPlaceholderText("Buscar…")).toBeNull();
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Abrir" }),
    ),
  );
});

test("the search also matches the note, so a parent lists what is in it", () => {
  renderPicker();

  fireEvent.change(search(), { target: { value: "escritura" } });

  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
    "LÁPICESahora en Escritura",
  ]);
});
