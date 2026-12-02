import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { useReorderDrag } from "./useReorderDrag";

const onMove = vi.fn();

function List({ disabled = false }: { disabled?: boolean }) {
  const ids = ["a", "b", "c"];
  const { dragging, over, itemProps, gripProps } = useReorderDrag({
    ids,
    disabled,
    onMove,
  });
  return (
    <ul>
      {ids.map((id) => (
        <li key={id} {...itemProps(id)} data-over={over === id}>
          <button type="button" {...gripProps(id)}>
            {id}
            {dragging === id && " (dragging)"}
          </button>
        </li>
      ))}
    </ul>
  );
}

const under = (id: string) => {
  document.elementFromPoint = vi.fn(() =>
    document.querySelector(`[data-reorder-id="${id}"] button`),
  );
};

afterEach(() => {
  onMove.mockReset();
  // @ts-expect-error jsdom does not implement it.
  delete document.elementFromPoint;
});

test("dropping an item on another one moves it there", () => {
  render(<List />);
  const handle = screen.getByRole("button", { name: "a" });

  fireEvent.pointerDown(handle, { clientX: 0, clientY: 0, button: 0 });
  under("c");
  fireEvent.pointerMove(handle, { clientX: 0, clientY: 40 });
  screen.getByRole("button", { name: "a (dragging)" });
  expect(screen.getByText("c").closest("li")?.dataset.over).toBe("true");
  fireEvent.pointerUp(handle, { clientX: 0, clientY: 40 });

  expect(onMove).toHaveBeenCalledWith(0, 2);
  expect(screen.queryByText(/dragging/)).toBeNull();
});

test("a press that barely moves is a click, not a drag", () => {
  render(<List />);
  const handle = screen.getByRole("button", { name: "a" });

  fireEvent.pointerDown(handle, { clientX: 0, clientY: 0, button: 0 });
  fireEvent.pointerMove(handle, { clientX: 1, clientY: 1 });
  fireEvent.pointerUp(handle, { clientX: 1, clientY: 1 });

  expect(onMove).not.toHaveBeenCalled();
});

test("dropping on itself or outside the list changes nothing", () => {
  render(<List />);
  const handle = screen.getByRole("button", { name: "b" });

  fireEvent.pointerDown(handle, { clientX: 0, clientY: 0, button: 0 });
  under("b");
  fireEvent.pointerMove(handle, { clientX: 0, clientY: 40 });
  fireEvent.pointerUp(handle, { clientX: 0, clientY: 40 });
  fireEvent.pointerDown(handle, { clientX: 0, clientY: 0, button: 0 });
  document.elementFromPoint = vi.fn(() => document.body);
  fireEvent.pointerMove(handle, { clientX: 0, clientY: 40 });
  fireEvent.pointerUp(handle, { clientX: 0, clientY: 40 });

  expect(onMove).not.toHaveBeenCalled();
});

test("nothing moves while it is disabled", () => {
  render(<List disabled />);
  const handle = screen.getByRole("button", { name: "a" });

  fireEvent.pointerDown(handle, { clientX: 0, clientY: 0, button: 0 });
  under("c");
  fireEvent.pointerMove(handle, { clientX: 0, clientY: 40 });
  fireEvent.pointerUp(handle, { clientX: 0, clientY: 40 });

  expect(onMove).not.toHaveBeenCalled();
});

test("the arrow keys move the focused grip one place, and stop at the ends", () => {
  render(<List />);

  fireEvent.keyDown(screen.getByRole("button", { name: "b" }), {
    key: "ArrowDown",
  });
  expect(onMove).toHaveBeenLastCalledWith(1, 2);

  fireEvent.keyDown(screen.getByRole("button", { name: "a" }), {
    key: "ArrowUp",
  });
  fireEvent.keyDown(screen.getByRole("button", { name: "c" }), {
    key: "ArrowDown",
  });
  fireEvent.keyDown(screen.getByRole("button", { name: "a" }), {
    key: "ArrowRight",
  });
  expect(onMove).toHaveBeenCalledTimes(1);
});
