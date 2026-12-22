import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { CategoryTag } from "./CategoryTag";

test("a long category name ends in an ellipsis instead of wrapping the pill", () => {
  render(
    <CategoryTag
      category={{
        slug: "cuadernos",
        name: "Cuadernos y agendas",
        icon: "tag",
        accent: "sky",
      }}
    />,
  );

  const name = screen.getByText("Cuadernos y agendas");
  expect(name.classList).toContain("truncate");
  expect(name.parentElement?.classList).toContain("max-w-full");
});
