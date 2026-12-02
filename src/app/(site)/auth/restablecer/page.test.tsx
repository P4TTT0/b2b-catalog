import { render, screen } from "@testing-library/react";
import {
  isValidElement,
  Suspense,
  type ReactElement,
  type ReactNode,
} from "react";
import { expect, test, vi } from "vitest";

import ResetPage from "./page";

vi.mock("./actions", () => ({ resetPassword: vi.fn() }));

// ContactLink is an async server component, which the test renderer cannot run.
vi.mock("@/ui/ContactLink", () => ({
  ContactLink: () => (
    <a href="mailto:contacto@example.com">contacto@example.com</a>
  ),
}));

function findSuspense(node: ReactNode): ReactElement | undefined {
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  if (node.type === Suspense) return node;
  for (const child of [node.props.children].flat()) {
    const found = findSuspense(child);
    if (found) return found;
  }
  return undefined;
}

// The content is an async server component, which the test renderer cannot run: call it directly.
async function show(query: Record<string, string>) {
  const page = ResetPage({
    searchParams: Promise.resolve(query),
  } as Parameters<typeof ResetPage>[0]);
  const content = (findSuspense(page)!.props as { children: ReactElement })
    .children as ReactElement<object, (props: object) => Promise<ReactNode>>;
  render(await content.type(content.props));
}

test("a link with a token shows the new password form", async () => {
  await show({ token_hash: "abc" });

  expect(screen.getByLabelText("Nueva contraseña")).toBeTruthy();
});

test("a link without a token shows the expired screen with a way to ask for a new one", async () => {
  await show({});

  expect(
    screen.getByRole("heading", { name: "Este enlace ya no sirve." }),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Pedir un enlace nuevo" })
      .getAttribute("href"),
  ).toBe("/recuperar");
});

test("a failed change shows the failure screen with a way to ask for a new link", async () => {
  await show({ error: "failed" });

  expect(
    screen.getByRole("heading", { name: "No pudimos cambiar tu contraseña." }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Pedir un enlace nuevo" }),
  ).toBeTruthy();
});
