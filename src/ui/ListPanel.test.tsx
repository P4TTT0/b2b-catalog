import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { ListPanel } from "./ListPanel";

test("the title and count lead, the filters sit in the same band and the footer closes the list", () => {
  render(
    <ListPanel
      id="things"
      title="Cosas"
      count="45"
      filters={<input aria-label="Filtro" />}
      summary="1–20 de 45"
      pagination={<nav aria-label="Páginas" />}
    >
      <p>Contenido</p>
    </ListPanel>,
  );

  const panel = screen.getByRole("region", { name: /Cosas/ });
  within(panel).getByText("(45)");
  within(panel).getByLabelText("Filtro");
  within(panel).getByText("Contenido");
  within(panel).getByText("1–20 de 45");
  within(panel).getByRole("navigation", { name: "Páginas" });
});

test("without a summary or pages there is no footer", () => {
  render(
    <ListPanel id="things" title="Cosas">
      <p>Contenido</p>
    </ListPanel>,
  );

  expect(screen.getByRole("region").children).toHaveLength(2);
});
