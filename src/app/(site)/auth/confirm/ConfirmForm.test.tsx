import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { confirmEmail } from "./actions";
import { ConfirmForm } from "./ConfirmForm";

vi.mock("./actions", () => ({ confirmEmail: vi.fn() }));

beforeEach(() => {
  vi.mocked(confirmEmail).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

test("the fields are grouped under four numbered sections", () => {
  render(<ConfirmForm tokenHash="abc" />);

  const groups = {
    "Tu comercio": ["Razón social", "Nombre del comercio", "CUIT"],
    Contacto: ["Nombre de contacto", "Teléfono"],
    "Dirección de entrega": ["Dirección", "Ciudad", "Código postal"],
    "Tu contraseña": ["Elegí una contraseña"],
  };
  for (const [title, labels] of Object.entries(groups)) {
    const section = screen
      .getByRole("heading", { name: title })
      .closest("section")!;
    for (const label of labels) {
      expect(within(section).getByLabelText(label)).toBeTruthy();
    }
  }
});

test("the CUIT help button explains the format when focused", async () => {
  render(<ConfirmForm tokenHash="abc" />);

  fireEvent.focus(
    screen.getByRole("button", { name: "Dónde encuentro el CUIT" }),
  );

  expect((await screen.findByRole("tooltip")).textContent).toMatch(
    /con o sin guiones/,
  );
});

test("the password toggle reveals and hides what was typed", () => {
  render(<ConfirmForm tokenHash="abc" />);
  const input = screen.getByLabelText("Elegí una contraseña");

  expect(input.getAttribute("type")).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  expect(input.getAttribute("type")).toBe("text");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
  expect(input.getAttribute("type")).toBe("password");
});

test("after field errors, the page glides to the first invalid field in form order and focuses it", async () => {
  // jsdom has no layout or matchMedia.
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false }) as MediaQueryList),
  );
  vi.mocked(confirmEmail).mockResolvedValue({
    errors: {
      password: "Completá este campo.",
      phone: "Completá este campo.",
      tax_id: "El CUIT tiene 11 dígitos.",
    },
  });
  const { container } = render(<ConfirmForm tokenHash="abc" />);

  await act(async () => {
    container.querySelector("form")!.requestSubmit();
  });

  const cuit = screen.getByLabelText("CUIT");
  expect(document.activeElement).toBe(cuit);
  expect(scrollIntoView).toHaveBeenCalledOnce();
  expect(scrollIntoView.mock.contexts[0]).toBe(cuit);
  expect(scrollIntoView).toHaveBeenCalledWith({
    block: "center",
    behavior: "smooth",
  });
});
