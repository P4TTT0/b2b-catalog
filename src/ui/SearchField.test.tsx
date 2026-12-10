import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { SearchField } from "./SearchField";

const onSearch = vi.fn();
const normalize = (typed: string) => typed.trim();

function show(value = "") {
  return render(
    <SearchField
      id="search"
      label="Buscar"
      value={value}
      normalize={normalize}
      onSearch={onSearch}
    />,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  onSearch.mockReset();
});
afterEach(() => vi.useRealTimers());

test("it applies once, a moment after the last key, with no submit button", () => {
  show();

  const field = screen.getByRole("searchbox", { name: "Buscar" });
  fireEvent.change(field, { target: { value: "bir" } });
  fireEvent.change(field, { target: { value: " birome " } });
  act(() => vi.advanceTimersByTime(200));
  expect(onSearch).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(150));

  expect(onSearch).toHaveBeenCalledExactlyOnceWith("birome");
  expect(screen.queryByRole("button", { name: "Buscar" })).toBeNull();
});

test("the clear button empties the search and applies it", () => {
  show("birome");

  fireEvent.click(screen.getByRole("button", { name: "Borrar la búsqueda" }));
  act(() => vi.advanceTimersByTime(350));

  expect(onSearch).toHaveBeenCalledWith("");
});

test("keys typed while a search loads are kept when it arrives", () => {
  const { rerender } = show();
  const field = screen.getByRole("searchbox") as HTMLInputElement;

  fireEvent.change(field, { target: { value: "lap" } });
  act(() => vi.advanceTimersByTime(350));
  expect(onSearch).toHaveBeenCalledWith("lap");
  fireEvent.change(field, { target: { value: "lapiz" } });

  rerender(
    <SearchField
      id="search"
      label="Buscar"
      value="lap"
      normalize={normalize}
      onSearch={onSearch}
    />,
  );

  expect(field.value).toBe("lapiz");
  act(() => vi.advanceTimersByTime(350));
  expect(onSearch).toHaveBeenLastCalledWith("lapiz");
});

test("the field follows a search that changed from outside", () => {
  const { rerender } = show("birome");

  rerender(
    <SearchField
      id="search"
      label="Buscar"
      value="lápiz"
      normalize={normalize}
      onSearch={onSearch}
    />,
  );

  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe(
    "lápiz",
  );
});
