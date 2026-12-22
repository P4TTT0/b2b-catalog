import {
  isValidElement,
  Suspense,
  type ReactElement,
  type ReactNode,
} from "react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { FullPageRedirect } from "./FullPageRedirect";
import LogInPage from "./page";

const mocks = vi.hoisted(() => ({ viewer: { kind: "guest" } as Viewer }));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("./LogInForm", () => ({ LogInForm: () => null }));
vi.mock("./SignUpForm", () => ({ SignUpForm: () => null }));

beforeEach(() => {
  mocks.viewer = { kind: "guest" };
});

function findSuspense(node: ReactNode): ReactElement | undefined {
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  if (node.type === Suspense) return node;
  const children = [node.props.children].flat();
  for (const child of children) {
    const found = findSuspense(child);
    if (found) return found;
  }
  return undefined;
}

// The session check is an async server component, which the test renderer cannot run: call it directly.
async function visit(next?: string) {
  const page = LogInPage({
    searchParams: Promise.resolve(next ? { next } : {}),
  } as Parameters<typeof LogInPage>[0]);
  const check = (findSuspense(page)!.props as { children: ReactElement })
    .children as ReactElement<object, (props: object) => Promise<ReactNode>>;
  return check.type(check.props);
}

// Where the page sends the visitor: the full page redirect's target, or null when they stay.
async function destination(next?: string) {
  const result = await visit(next);
  if (result === null) return null;
  const redirect = result as ReactElement<{ to: string }>;
  expect(redirect.type).toBe(FullPageRedirect);
  return redirect.props.to;
}

test("a guest stays on the page", async () => {
  await expect(destination("/carrito")).resolves.toBeNull();
});

test.each<Viewer>([
  { kind: "admin" },
  { kind: "user", client: null },
  {
    kind: "user",
    client: { status: "pending", businessName: "x", minimumRequired: false },
  },
  {
    kind: "user",
    client: { status: "approved", businessName: "x", minimumRequired: false },
  },
  {
    kind: "user",
    client: { status: "blocked", businessName: "x", minimumRequired: false },
  },
])(
  "a signed-in user is sent to the page they came from (%o)",
  async (viewer) => {
    mocks.viewer = viewer;

    await expect(destination("/carrito")).resolves.toBe("/carrito");
  },
);

test("a signed-in user without a next page goes home, and an unsafe next is ignored", async () => {
  mocks.viewer = { kind: "admin" };

  await expect(destination()).resolves.toBe("/");
  await expect(destination("//evil.example")).resolves.toBe("/");
});

test("a signed-in user whose next is the login page itself goes home instead of reloading it", async () => {
  mocks.viewer = { kind: "user", client: null };

  await expect(destination("/ingresar")).resolves.toBe("/");
});
