import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { expect, test, vi } from "vitest";

import { AdminLogInForm } from "@/app/admin/AdminLogInForm";
import { ConfirmForm } from "@/app/(site)/auth/confirm/ConfirmForm";
import { ResetForm } from "@/app/(site)/auth/restablecer/ResetForm";
import { LogInForm } from "@/app/(site)/ingresar/LogInForm";
import { SignUpForm } from "@/app/(site)/ingresar/SignUpForm";
import { RecoverForm } from "@/app/(site)/recuperar/RecoverForm";

// A widget that never solves: until a token exists no form can be submitted.
vi.mock("@marsidev/react-turnstile", () => ({ Turnstile: () => null }));
vi.mock("@/app/admin/logInAdmin", () => ({ logInAdmin: vi.fn() }));
vi.mock("@/app/(site)/auth/confirm/actions", () => ({ confirmEmail: vi.fn() }));
vi.mock("@/app/(site)/auth/restablecer/actions", () => ({
  resetPassword: vi.fn(),
}));
vi.mock("@/app/(site)/ingresar/logIn", () => ({ logIn: vi.fn() }));
vi.mock("@/app/(site)/ingresar/signUp", () => ({ signUp: vi.fn() }));
vi.mock("@/app/(site)/recuperar/recover", () => ({ recoverPassword: vi.fn() }));

test.each<[string, ReactElement]>([
  ["sign-up", <SignUpForm key="a" contact={null} />],
  ["client login", <LogInForm key="b" contact={null} />],
  ["admin login", <AdminLogInForm key="c" />],
  ["recovery", <RecoverForm key="d" />],
  ["registration confirmation", <ConfirmForm key="e" tokenHash="abc" />],
  ["password reset", <ResetForm key="f" tokenHash="abc" />],
])(
  "the %s form cannot be submitted until the captcha has a token",
  (_name, form) => {
    render(form);

    const button = screen.getByRole("button", { name: "Verificando…" });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("type")).toBe("submit");
  },
);
