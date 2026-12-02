import { gzipSync } from "node:zlib";

import { beforeEach, expect, test, vi } from "vitest";

import { buildDbf, type TestField } from "@/ventas32/buildDbf";

import { POST } from "./route";

const supabase = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/auth/adminClient", () => ({
  createAdminClient: () => ({ rpc: supabase.rpc }),
}));

const fields: TestField[] = [
  { name: "CLISTA", type: "N", length: 4 },
  { name: "CODIGO", type: "C", length: 10 },
  { name: "FECHA_MOD", type: "D", length: 8 },
  { name: "VENTAU", type: "N", length: 16, decimals: 4 },
];
const row = (list: string, code: string, date: string, price: string) => ({
  CLISTA: list,
  CODIGO: code,
  FECHA_MOD: date,
  VENTAU: price,
});

// The four files the sync needs; a test overrides the ones it cares about.
const allFiles = () => ({
  FRGVLP00: validFile(),
  FTGVAR00: articleFile(),
  FTFFCC00: rubroFile(),
  FTFFCCSR: subrubroFile(),
});

function upload(
  files: Record<string, Uint8Array>,
  token: string | null = "tok",
) {
  const parts = { ...allFiles(), ...files };
  const form = new FormData();
  for (const [name, bytes] of Object.entries(parts)) {
    form.set(name, new Blob([new Uint8Array(gzipSync(bytes))]), `${name}.gz`);
  }
  return new Request("http://localhost/api/ventas32/sync", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: form,
  });
}

const articleFile = () =>
  buildDbf(
    [
      { name: "CODIGO", type: "C", length: 10 },
      { name: "DESC", type: "C", length: 35 },
      { name: "RUBRO", type: "N", length: 4 },
      { name: "SRUBRO", type: "N", length: 6 },
      { name: "EN_LISTA", type: "C", length: 1 },
      { name: "ACTIVO", type: "L", length: 1 },
    ],
    [
      {
        CODIGO: "0000033030",
        DESC: "CUADERNO A4",
        RUBRO: "3",
        SRUBRO: "12",
        EN_LISTA: "S",
        ACTIVO: "T",
      },
    ],
  );
const rubroFile = () =>
  buildDbf(
    [
      { name: "CTRG", type: "C", length: 1 },
      { name: "CCON", type: "N", length: 4 },
      { name: "DLNG", type: "C", length: 20 },
    ],
    [{ CTRG: "R", CCON: "3", DLNG: "LIBRERIA" }],
  );
const subrubroFile = () =>
  buildDbf(
    [
      { name: "CTRG", type: "C", length: 1 },
      { name: "CCON", type: "N", length: 6 },
      { name: "DLNG", type: "C", length: 50 },
    ],
    [{ CTRG: "S", CCON: "12", DLNG: "CUADERNOS" }],
  );

const validFile = () =>
  buildDbf(fields, [
    row("1", "0000033030", "20261101", "100.0000"),
    row("1", "0000033030", "20261105", "120.0000"),
    row("2", "0000000999", "20030101", "5.0000"),
  ]);

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VENTAS32_SYNC_TOKEN", "tok");
  vi.spyOn(console, "error").mockImplementation(() => {});
  supabase.rpc.mockResolvedValue({ data: { updated: 1 }, error: null });
});

test("answers 503 when the token is not configured", async () => {
  vi.stubEnv("VENTAS32_SYNC_TOKEN", "");
  const response = await POST(upload({ FRGVLP00: validFile() }));
  expect(response.status).toBe(503);
  expect(supabase.rpc).not.toHaveBeenCalled();
});

test("answers 401 without the right token and touches nothing", async () => {
  expect((await POST(upload({ FRGVLP00: validFile() }, null))).status).toBe(
    401,
  );
  expect((await POST(upload({ FRGVLP00: validFile() }, "bad"))).status).toBe(
    401,
  );
  expect(supabase.rpc).not.toHaveBeenCalled();
});

test("applies the products and the prices of list 1 together, with normalized codes", async () => {
  const response = await POST(upload({ SOMETHING_ELSE: new Uint8Array(3) }));

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ updated: 1 });
  expect(supabase.rpc).toHaveBeenCalledTimes(1);
  expect(supabase.rpc).toHaveBeenCalledWith("apply_ventas32_sync", {
    p_products: [
      {
        code: "33030",
        name: "CUADERNO A4",
        rubro_code: "3",
        rubro_name: "LIBRERIA",
        subrubro_code: "12",
        subrubro_name: "CUADERNOS",
        is_listed: true,
      },
    ],
    p_prices: [{ code: "33030", price: 120 }],
    p_product_duplicates: 0,
    p_product_invalid_rows: 0,
    p_duplicates: 1,
    p_invalid_rows: 0,
  });
});

test("a file cut short is refused and the failure is recorded", async () => {
  const bytes = validFile();
  const response = await POST(
    upload({ FRGVLP00: bytes.subarray(0, bytes.length - 10) }),
  );

  expect(response.status).toBe(422);
  expect(supabase.rpc).toHaveBeenCalledTimes(1);
  expect(supabase.rpc).toHaveBeenCalledWith("record_ventas32_failure", {
    p_error: expect.stringContaining("incomplete copy"),
  });
});

test.each(["FRGVLP00", "FTGVAR00", "FTFFCC00", "FTFFCCSR"])(
  "a missing %s is refused and recorded, and nothing is applied",
  async (name) => {
    const form = new FormData();
    for (const [key, bytes] of Object.entries(allFiles())) {
      if (key === name) continue;
      form.set(key, new Blob([new Uint8Array(gzipSync(bytes))]));
    }

    const response = await POST(
      new Request("http://localhost/api/ventas32/sync", {
        method: "POST",
        headers: { authorization: "Bearer tok" },
        body: form,
      }),
    );

    expect(response.status).toBe(422);
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(supabase.rpc).toHaveBeenCalledWith("record_ventas32_failure", {
      p_error: `Missing file ${name}`,
    });
  },
);

test("a file that is not gzip is refused", async () => {
  const form = new FormData();
  form.set("FRGVLP00", new Blob([new Uint8Array([1, 2, 3])]));
  const response = await POST(
    new Request("http://localhost/api/ventas32/sync", {
      method: "POST",
      headers: { authorization: "Bearer tok" },
      body: form,
    }),
  );
  expect(response.status).toBe(422);
});

test("a database failure answers 500 and is recorded without details", async () => {
  supabase.rpc.mockResolvedValueOnce({ data: null, error: { code: "23514" } });

  const response = await POST(upload({ FRGVLP00: validFile() }));

  expect(response.status).toBe(500);
  expect(supabase.rpc).toHaveBeenLastCalledWith("record_ventas32_failure", {
    p_error: "The database refused the sync",
  });
});

test("a sync the database refuses for unlisting too much is recorded with its reason", async () => {
  supabase.rpc.mockResolvedValueOnce({
    data: null,
    error: {
      code: "V3201",
      message:
        "Refusing to unlist 40 products that the file drops or marks as not listed",
    },
  });

  const response = await POST(upload({}));

  expect(response.status).toBe(422);
  expect(supabase.rpc).toHaveBeenLastCalledWith("record_ventas32_failure", {
    p_error:
      "Refusing to unlist 40 products that the file drops or marks as not listed",
  });
});

test("an article file with no usable article is refused and recorded", async () => {
  const response = await POST(
    upload({
      FTGVAR00: buildDbf(
        [
          { name: "CODIGO", type: "C", length: 10 },
          { name: "DESC", type: "C", length: 35 },
          { name: "RUBRO", type: "N", length: 4 },
          { name: "SRUBRO", type: "N", length: 6 },
          { name: "EN_LISTA", type: "C", length: 1 },
          { name: "ACTIVO", type: "L", length: 1 },
        ],
        [],
      ),
    }),
  );

  expect(response.status).toBe(422);
  expect(supabase.rpc).toHaveBeenCalledTimes(1);
  expect(supabase.rpc).toHaveBeenCalledWith("record_ventas32_failure", {
    p_error: expect.stringContaining("no usable articles"),
  });
});

test("a file with no usable prices is refused and recorded", async () => {
  const empty = buildDbf(fields, [row("2", "1", "20030101", "5.0000")]);

  const response = await POST(upload({ FRGVLP00: empty }));

  expect(response.status).toBe(422);
  expect(supabase.rpc).toHaveBeenCalledWith("record_ventas32_failure", {
    p_error: expect.stringContaining("no usable prices"),
  });
});

test("an unexpected error answers 500 and is recorded", async () => {
  supabase.rpc.mockRejectedValueOnce(new Error("network down"));

  const response = await POST(upload({ FRGVLP00: validFile() }));

  expect(response.status).toBe(500);
  expect(supabase.rpc).toHaveBeenLastCalledWith("record_ventas32_failure", {
    p_error: "Unexpected error",
  });
});

test("a failure that cannot be recorded still answers", async () => {
  supabase.rpc.mockResolvedValueOnce({ data: null, error: { code: "08006" } });
  supabase.rpc.mockRejectedValueOnce(new Error("still down"));

  const response = await POST(upload({ FRGVLP00: validFile() }));

  expect(response.status).toBe(500);
});
