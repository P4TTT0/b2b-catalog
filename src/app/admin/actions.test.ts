import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { approvalEmail } from "@/email/approvalEmail";

import {
  approveClient,
  blockClient,
  setMinimumRequired,
  unblockClient,
} from "./actions";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  rpc: vi.fn(),
  storeName: vi.fn(),
  revalidatePath: vi.fn(),
  sessionClientFails: false,
  sendEmail: vi.fn(),
}));
vi.mock("@/email/sendEmail", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => {
    if (mocks.sessionClientFails) throw new Error("no cookies");
    return client;
  },
}));
const client = {
  rpc: mocks.rpc,
  from: () => ({
    select: () => ({
      eq: () => ({ maybeSingle: mocks.storeName }),
    }),
  }),
};
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

const ID = "00000000-0000-0000-0000-00000000000a";

// set_client_status answers true on the client's first approval; get_client_email returns the address.
function database({
  firstApproval = false,
  email = { data: "cliente@example.com", error: null } as object,
} = {}) {
  mocks.rpc.mockImplementation(async (name: string) =>
    name === "get_client_email" ? email : { data: firstApproval, error: null },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SITE_URL", "https://lionel.example");
  mocks.sendEmail.mockResolvedValue(undefined);
  database();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.sessionClientFails = false;
  mocks.storeName.mockResolvedValue({ data: { store_name: "Librería Sol" } });
});

test.each([
  [approveClient, "approved", "Librería Sol quedó aprobado."],
  [blockClient, "blocked", "Librería Sol quedó bloqueado."],
  [unblockClient, "approved", "Librería Sol quedó desbloqueado."],
])(
  "an admin changes the status and gets the confirmation",
  async (action, status, message) => {
    expect(await action(ID)).toEqual({ ok: true, message });
    expect(mocks.rpc).toHaveBeenCalledWith("set_client_status", {
      p_client_id: ID,
      p_status: status,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin", "layout");
  },
);

test.each<Viewer>([
  { kind: "guest" },
  {
    kind: "user",
    client: { status: "approved", businessName: "x", minimumRequired: false },
  },
])(
  "anyone who is not an admin is rejected without calling the database (%o)",
  async (viewer) => {
    mocks.viewer = viewer;

    const result = await approveClient(ID);

    expect(result.ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  },
);

test("a database error is an error message, and the page is not refreshed", async () => {
  mocks.rpc.mockResolvedValue({
    error: { code: "42501", status: 400, message: "private detail" },
  });

  const result = await blockClient(ID);

  expect(result).toEqual({
    ok: false,
    message: "No pudimos guardar el cambio. Probá de nuevo en unos minutos.",
  });
  expect(console.error).toHaveBeenCalledWith(
    "Could not change the client status",
    { code: "42501", status: 400 },
  );
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});

test("an unknown client says so", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "P0002", status: 400 } });

  expect(await approveClient(ID)).toEqual({
    ok: false,
    message: "No encontramos ese comercio.",
  });
});

test("the confirmation still works when the store name cannot be read", async () => {
  mocks.storeName.mockResolvedValue({ data: null });

  expect((await approveClient(ID)).message).toBe("El comercio quedó aprobado.");
});

test("a failure creating the session client is the generic error, not a thrown exception", async () => {
  mocks.sessionClientFails = true;

  expect(await approveClient(ID)).toEqual({
    ok: false,
    message: "No pudimos guardar el cambio. Probá de nuevo en unos minutos.",
  });
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});

test("the first approval emails the client the notice with the login link", async () => {
  database({ firstApproval: true });

  expect(await approveClient(ID)).toEqual({
    ok: true,
    message: "Librería Sol quedó aprobado.",
  });
  expect(mocks.sendEmail).toHaveBeenCalledOnce();
  expect(mocks.sendEmail).toHaveBeenCalledWith({
    to: "cliente@example.com",
    ...approvalEmail("https://lionel.example", "cliente@example.com"),
  });
  expect(mocks.sendEmail.mock.calls[0][0].html).toContain(
    "https://lionel.example/ingresar#email=cliente%40example.com",
  );
});

test("unblocking a client that was never approved is its first approval and sends the notice", async () => {
  database({ firstApproval: true });

  await unblockClient(ID);

  expect(mocks.sendEmail).toHaveBeenCalledOnce();
});

test.each([approveClient, blockClient, unblockClient])(
  "a change that is not the first approval sends nothing",
  async (action) => {
    database({ firstApproval: false });

    expect((await action(ID)).warning).toBeUndefined();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  },
);

test("a send failure keeps the approval and warns the admin, logging only the code", async () => {
  database({ firstApproval: true });
  mocks.sendEmail.mockRejectedValue(
    Object.assign(new Error("cliente@example.com refused"), {
      code: "ECONNECTION",
    }),
  );

  expect(await approveClient(ID)).toEqual({
    ok: true,
    warning: true,
    message:
      "Librería Sol quedó aprobado, pero no pudimos enviarle el email de aviso.",
  });
  expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin", "layout");
  expect(console.error).toHaveBeenCalledWith(
    "Could not send the approval email",
    { code: "ECONNECTION", status: undefined },
  );
});

test("a failure reading the client's email keeps the approval and warns the admin", async () => {
  database({
    firstApproval: true,
    email: { data: null, error: { code: "42501", status: 400 } },
  });

  const result = await unblockClient(ID);

  expect(result).toEqual({
    ok: true,
    warning: true,
    message:
      "Librería Sol quedó desbloqueado, pero no pudimos enviarle el email de aviso.",
  });
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

test.each([
  [true, "Ahora tiene que llegar al monto mínimo para enviar pedidos."],
  [false, "Ahora puede enviar pedidos de cualquier monto."],
])(
  "an admin sets the minimum order required to %s",
  async (required, message) => {
    expect(await setMinimumRequired(ID, required)).toEqual({
      ok: true,
      message,
    });
    expect(mocks.rpc).toHaveBeenCalledWith("set_client_minimum_required", {
      p_client_id: ID,
      p_required: required,
    });
  },
);

test("anyone who is not an admin cannot set the minimum order", async () => {
  mocks.viewer = {
    kind: "user",
    client: { status: "approved", businessName: "x", minimumRequired: false },
  };

  expect((await setMinimumRequired(ID, false)).ok).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("an unknown client is reported as not found", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "P0002", status: 400 } });

  expect(await setMinimumRequired(ID, true)).toEqual({
    ok: false,
    message: "No encontramos ese comercio.",
  });
});
