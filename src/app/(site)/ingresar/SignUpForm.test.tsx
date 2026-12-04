import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { signUp } from "./signUp";
import { SignUpForm } from "./SignUpForm";

vi.mock("./signUp", () => ({ signUp: vi.fn() }));

const EMAIL = "contacto@example.com";
const contact = <a href={`mailto:${EMAIL}`}>{EMAIL}</a>;

beforeEach(() => {
  vi.mocked(signUp).mockReset();
});

async function submitEmail(email: string) {
  const { container } = render(<SignUpForm contact={contact} />);
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: email },
  });
  await act(async () => {
    container.querySelector("form")!.requestSubmit();
  });
}

test("the button stays disabled until an email is typed", () => {
  render(<SignUpForm contact={contact} />);
  const button = screen.getByRole("button", { name: "Continuar" });
  const input = screen.getByLabelText("Email");

  expect(button).toHaveProperty("disabled", true);
  fireEvent.change(input, { target: { value: "   " } });
  expect(button).toHaveProperty("disabled", true);
  fireEvent.change(input, { target: { value: "tienda@example.com" } });
  expect(button).toHaveProperty("disabled", false);
});

test("after a sent sign-up it shows where the link went and focuses the heading", async () => {
  vi.mocked(signUp).mockResolvedValue({
    status: "sent",
    email: "tienda@example.com",
  });

  await submitEmail("tienda@example.com");

  const heading = await screen.findByRole("heading", {
    name: "Revisá tu email",
  });
  expect(screen.getByText("tienda@example.com")).toBeTruthy();
  expect(screen.getByText(/ya tiene una cuenta/)).toBeTruthy();
  expect(document.activeElement).toBe(heading);
});

test("after a failed sign-up it shows an alert with the distributor's email", async () => {
  vi.mocked(signUp).mockResolvedValue({ status: "failed" });

  await submitEmail("tienda@example.com");

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("No pudimos crear tu cuenta.");
  const link = screen.getByRole("link", { name: EMAIL });
  expect(link.getAttribute("href")).toBe(`mailto:${EMAIL}`);
});

test("a new attempt takes the failure alert away", async () => {
  vi.mocked(signUp).mockResolvedValue({ status: "failed" });
  await submitEmail("tienda@example.com");
  await screen.findByRole("alert");

  const attempt = Promise.withResolvers<{ status: "failed" }>();
  vi.mocked(signUp).mockReturnValue(attempt.promise);
  await act(async () => {
    document.querySelector("form")!.requestSubmit();
  });

  expect(screen.queryByRole("alert")).toBeNull();
  // Settled, so the pending action does not hold up the next test's transitions.
  await act(async () => attempt.resolve({ status: "failed" }));
});

test("a field error marks the input invalid and links it to the message", async () => {
  vi.mocked(signUp).mockResolvedValue({ error: "Completá este campo." });

  await submitEmail("tienda@example.com");

  const message = await screen.findByText("Completá este campo.");
  const input = screen.getByLabelText("Email");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("aria-describedby")).toContain(message.id);
});
