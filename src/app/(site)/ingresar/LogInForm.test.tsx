import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { LogInForm } from "./LogInForm";
import { logIn } from "./logIn";

vi.mock("./logIn", () => ({ logIn: vi.fn() }));

const EMAIL = "contacto@example.com";
const contact = <a href={`mailto:${EMAIL}`}>{EMAIL}</a>;

test("a blocked account shows the notice with a link to the distributor", async () => {
  vi.mocked(logIn).mockResolvedValue({ blocked: true });
  const { container } = render(<LogInForm contact={contact} />);
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "a@b.com" },
  });
  await act(async () => {
    container.querySelector("form")!.requestSubmit();
  });

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("Tu cuenta está bloqueada.");
  expect(screen.getByRole("link", { name: EMAIL }).getAttribute("href")).toBe(
    `mailto:${EMAIL}`,
  );
});

afterEach(() => history.replaceState(null, "", "/"));

test("the email in the link fragment is prefilled, the password gets focus and the fragment is removed", () => {
  history.replaceState(
    { __NA: true },
    "",
    "/ingresar?next=%2Fcarrito#email=a%2Bb%40c.com",
  );

  render(<LogInForm contact={contact} />);

  expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(
    "a+b@c.com",
  );
  expect(document.activeElement).toBe(screen.getByLabelText("Contraseña"));
  expect(location.pathname + location.search + location.hash).toBe(
    "/ingresar?next=%2Fcarrito",
  );
  // Next's router keeps its data in history.state; Back/Forward breaks without it.
  expect(history.state).toEqual({ __NA: true });
});

test.each(["", "#", "#email=", "#other=1"])(
  "a link without an email (%j) leaves the form alone",
  (hash) => {
    history.replaceState(null, "", `/ingresar${hash}`);

    render(<LogInForm contact={contact} />);

    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("");
    expect(document.activeElement).toBe(document.body);
  },
);

test("it links to password recovery", () => {
  render(<LogInForm contact={contact} />);

  expect(
    screen
      .getByRole("link", { name: "¿Olvidaste tu contraseña?" })
      .getAttribute("href"),
  ).toBe("/recuperar");
});

test("it sends the page it came from, read from the URL", async () => {
  history.replaceState(null, "", "/ingresar?next=%2Fpedido");
  vi.mocked(logIn).mockResolvedValue({});
  const { container } = render(<LogInForm contact={contact} />);
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "a@b.com" },
  });

  await act(async () => {
    container.querySelector("form")!.requestSubmit();
  });

  const sent = vi.mocked(logIn).mock.lastCall![1];
  expect(sent.get("next")).toBe("/pedido");
});
