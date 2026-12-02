import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ProductPhoto } from "./ProductPhoto";

test("a photo that fails to load falls back to the category icon", () => {
  const { container } = render(
    <ProductPhoto
      src="/missing.jpg"
      alt="Cuaderno A4"
      icon="notebook"
      sizes="320px"
      className=""
      iconClassName=""
    />,
  );

  fireEvent.error(screen.getByRole("img", { name: "Cuaderno A4" }));

  expect(screen.queryByRole("img", { name: "Cuaderno A4" })).toBeNull();
  expect(container.querySelector("svg")).not.toBeNull();
});
