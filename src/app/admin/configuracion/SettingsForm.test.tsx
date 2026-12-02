import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { saveSiteSettings } from "./actions";
import { SettingsForm } from "./SettingsForm";

vi.mock("./actions", () => ({ saveSiteSettings: vi.fn() }));

const settings = {
  email: "ventas@lionel.example",
  phone: "11 5555 0000",
  minOrderNet: 130000,
  instagram: "lionel.distribuidora",
};

beforeEach(() => {
  vi.mocked(saveSiteSettings).mockReset();
});

const saveButton = () =>
  screen.getByRole("button", { name: /Guardá los cambios|Guardando/ });
const amount = () => screen.getByLabelText("Monto mínimo sin IVA");

function change(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submit(container: HTMLElement) {
  return act(async () => {
    container.querySelector("form")!.requestSubmit();
  });
}

test("the form starts with the saved settings, the amount with thousands separators", () => {
  render(<SettingsForm settings={settings} />);

  expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(
    "ventas@lionel.example",
  );
  expect((screen.getByLabelText("Teléfono") as HTMLInputElement).value).toBe(
    "11 5555 0000",
  );
  expect(
    (screen.getByLabelText("Usuario de Instagram") as HTMLInputElement).value,
  ).toBe("lionel.distribuidora");
  expect((amount() as HTMLInputElement).value).toBe("130.000");
});

test("the save button is off until something changes, and off again when the change is undone", () => {
  render(<SettingsForm settings={settings} />);
  expect((saveButton() as HTMLButtonElement).disabled).toBe(true);

  change("Email", "otro@lionel.example");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(false);

  change("Email", "  ventas@lionel.example ");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(true);

  change("Teléfono", "11 5555 0001");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(false);
  change("Teléfono", " 11 5555 0000 ");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(true);

  change("Monto mínimo sin IVA", "150.000");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(false);
  change("Monto mínimo sin IVA", "130000");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(true);
});

test("the amount is formatted as it is typed and anything but digits is dropped", () => {
  render(<SettingsForm settings={settings} />);

  change("Monto mínimo sin IVA", "1234567");
  expect((amount() as HTMLInputElement).value).toBe("1.234.567");

  change("Monto mínimo sin IVA", "1.234.56a,7");
  expect((amount() as HTMLInputElement).value).toBe("1.234.567");

  change("Monto mínimo sin IVA", "1.234.56");
  expect((amount() as HTMLInputElement).value).toBe("123.456");
});

test("saving sends the plain integer, confirms it and makes the saved values the new baseline", async () => {
  vi.mocked(saveSiteSettings).mockResolvedValue({
    ok: true,
    message: "Guardamos los cambios.",
  });
  const { container } = render(<SettingsForm settings={settings} />);
  change("Monto mínimo sin IVA", "150.000");

  await submit(container);

  const sent = vi.mocked(saveSiteSettings).mock.calls[0][0];
  expect(Object.fromEntries(sent)).toEqual({
    email: "ventas@lionel.example",
    phone: "11 5555 0000",
    instagram: "lionel.distribuidora",
    minOrderNet: "150000",
  });
  await screen.findByText("Guardamos los cambios.");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(true);

  change("Monto mínimo sin IVA", "130.000");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(false);
});

test("a rejected field shows its error, keeps what was typed and leaves the button on", async () => {
  vi.mocked(saveSiteSettings).mockResolvedValue({
    ok: false,
    message: "Revisá los campos marcados.",
    errors: { instagram: "Ingresá solo el usuario, sin @ ni link." },
  });
  const { container } = render(<SettingsForm settings={settings} />);
  const instagram = screen.getByLabelText("Usuario de Instagram");
  fireEvent.change(instagram, { target: { value: "@lionel" } });

  await submit(container);

  expect(
    (await screen.findByText("Ingresá solo el usuario, sin @ ni link."))
      .textContent,
  ).toBeTruthy();
  expect(instagram.getAttribute("aria-invalid")).toBe("true");
  expect((instagram as HTMLInputElement).value).toBe("@lionel");
  expect((saveButton() as HTMLButtonElement).disabled).toBe(false);
});

test("leading zeros typed in the amount do not show", () => {
  render(<SettingsForm settings={settings} />);

  change("Monto mínimo sin IVA", "00130000");

  expect((amount() as HTMLInputElement).value).toBe("130.000");
});

test("clearing the amount and saving shows the rejection under the field", async () => {
  vi.mocked(saveSiteSettings).mockResolvedValue({
    ok: false,
    message: "Revisá los campos marcados.",
    errors: {
      minOrderNet: "Ingresá un monto en pesos mayor a 0, sin decimales.",
    },
  });
  const { container } = render(<SettingsForm settings={settings} />);
  change("Monto mínimo sin IVA", "");

  await submit(container);

  expect(
    Object.fromEntries(vi.mocked(saveSiteSettings).mock.calls[0][0])
      .minOrderNet,
  ).toBe("");
  expect(
    await screen.findByText(
      "Ingresá un monto en pesos mayor a 0, sin decimales.",
    ),
  ).toBeTruthy();
  expect(amount().getAttribute("aria-invalid")).toBe("true");
});
