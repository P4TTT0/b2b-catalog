import { beforeEach, expect, test, vi } from "vitest";

import type { Viewer } from "@/auth/viewer";

import { markReviewed, saveProduct, setSoldOut } from "./actions";

const mocks = vi.hoisted(() => ({
  viewer: { kind: "admin" } as Viewer,
  rpc: vi.fn(),
  current: vi.fn(),
  reviewDelete: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/auth/viewer", () => ({ getViewer: async () => mocks.viewer }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

// from("products").select().eq().maybeSingle() reads the product; from("product_reviews").delete().eq() clears the mark.
function table() {
  return {
    select: () => ({ eq: () => ({ maybeSingle: mocks.current }) }),
    delete: () => ({ eq: mocks.reviewDelete }),
  };
}
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({ from: table, rpc: mocks.rpc }),
}));

function form(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const fields = {
    code: "41210",
    displayName: "Birome Bic Cristal azul",
    description: "",
    minQuantity: "10",
    step: "10",
    salePrice: "",
    newUntil: "",
    saleUntil: "",
    soldOut: "false",
    ...overrides,
  };
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.viewer = { kind: "admin" };
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  mocks.current.mockResolvedValue({
    data: {
      id: "p1",
      sold_out: false,
      product_prices: { price: 1000, sale_price: null },
    },
    error: null,
  });
});

const notAdmins: Viewer[] = [
  { kind: "guest" },
  {
    kind: "user",
    client: { status: "approved", businessName: "x", minimumRequired: false },
  },
];

test("setSoldOut marks the product through one call and refreshes the catalog", async () => {
  mocks.rpc.mockResolvedValue({ data: true, error: null });

  const result = await setSoldOut("41210", true);

  expect(result).toEqual({
    ok: true,
    message: "Marcamos el producto como agotado.",
  });
  expect(mocks.rpc).toHaveBeenCalledWith("set_sold_out", {
    p_code: "41210",
    p_sold_out: true,
  });
  expect(mocks.revalidatePath).toHaveBeenCalledWith(
    "/admin/catalogo",
    "layout",
  );
});

test("setSoldOut reports a product it could not find", async () => {
  mocks.rpc.mockResolvedValue({ data: false, error: null });

  expect((await setSoldOut("NOPE", false)).ok).toBe(false);
});

test("setSoldOut reports a failure without throwing", async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { code: "XX000" } });

  expect((await setSoldOut("41210", true)).ok).toBe(false);
});

test.each(notAdmins)(
  "who is not an admin changes no sold-out state (%o)",
  async (viewer) => {
    mocks.viewer = viewer;

    expect((await setSoldOut("41210", true)).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  },
);

// The arguments of the last save_product call.
function saved() {
  const call = mocks.rpc.mock.lastCall;
  expect(call?.[0]).toBe("save_product");
  return call?.[1] as Record<string, unknown>;
}

test("saveProduct saves the fields the admin owns in one call", async () => {
  const result = await saveProduct(form({ description: " Caja x 50 " }));

  expect(result).toEqual({ ok: true, message: "Guardamos el producto 41210." });
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
  expect(saved()).toEqual({
    p_code: "41210",
    p_display_name: "Birome Bic Cristal azul",
    p_description: "Caja x 50",
    p_min_quantity: 10,
    p_step: 10,
    p_new_until: null,
    p_category_id: null,
    p_sold_out: null,
    p_set_sale_price: false,
    p_sale_price: null,
    p_set_sale_until: false,
    p_sale_until: null,
  });
  expect(mocks.revalidatePath).toHaveBeenCalledWith(
    "/admin/catalogo",
    "layout",
  );
});

test("saveProduct files the product under a category, or takes it out of one", async () => {
  const id = "3f0c1c52-8d6e-4a52-9a66-0d6c9a4f1b10";

  await saveProduct(form({ categoryId: id }));
  expect(saved()).toMatchObject({ p_category_id: id });

  await saveProduct(form({ categoryId: "" }));
  expect(saved()).toMatchObject({ p_category_id: null });
});

test("saveProduct says when the chosen category no longer exists", async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { code: "23503" } });

  const result = await saveProduct(
    form({ categoryId: "3f0c1c52-8d6e-4a52-9a66-0d6c9a4f1b10" }),
  );

  expect(result).toEqual({
    ok: false,
    message: "Esa categoría ya no existe. Recargá la página.",
  });
});

test("saveProduct sets and clears the sale price", async () => {
  await saveProduct(form({ salePrice: "900" }));
  expect(saved()).toMatchObject({ p_set_sale_price: true, p_sale_price: 900 });

  mocks.current.mockResolvedValue({
    data: {
      id: "p1",
      sold_out: false,
      product_prices: { price: 1000, sale_price: 900 },
    },
    error: null,
  });
  await saveProduct(form({ salePrice: "" }));
  expect(saved()).toMatchObject({ p_set_sale_price: true, p_sale_price: null });
});

test("saveProduct leaves a sale price with cents alone when the form did not touch it", async () => {
  mocks.current.mockResolvedValue({
    data: {
      id: "p1",
      sold_out: false,
      product_prices: { price: 1000, sale_price: 899.5 },
    },
    error: null,
  });

  await saveProduct(form({ salePrice: "900" }));

  expect(saved()).toMatchObject({ p_set_sale_price: false });
});

test("saveProduct sends the sold-out state only when it changed", async () => {
  await saveProduct(form({ soldOut: "true" }));
  expect(saved()).toMatchObject({ p_sold_out: true });

  await saveProduct(form({ soldOut: "false" }));
  expect(saved()).toMatchObject({ p_sold_out: null });
});

test("saveProduct leaves the sold-out state alone when the form sends no flag", async () => {
  const data = form();
  data.delete("soldOut");

  await saveProduct(data);

  expect(saved()).toMatchObject({ p_sold_out: null });
});

test("saveProduct returns the field errors and saves nothing", async () => {
  const result = await saveProduct(
    form({ minQuantity: "0", salePrice: "1000" }),
  );

  expect(result).toMatchObject({
    ok: false,
    errors: { minQuantity: expect.any(String), salePrice: expect.any(String) },
  });
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("saveProduct says so when the product does not exist", async () => {
  mocks.current.mockResolvedValue({ data: null, error: null });

  expect((await saveProduct(form())).ok).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("saveProduct does not report success when the function changed nothing", async () => {
  mocks.rpc.mockResolvedValue({ data: false, error: null });

  expect((await saveProduct(form())).ok).toBe(false);
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});

test.each(notAdmins)(
  "who is not an admin saves no product (%o)",
  async (viewer) => {
    mocks.viewer = viewer;

    expect((await saveProduct(form())).ok).toBe(false);
    expect(mocks.current).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  },
);

test("markReviewed deletes the product's review mark", async () => {
  mocks.reviewDelete.mockResolvedValue({ error: null });

  const result = await markReviewed("41210");

  expect(result.ok).toBe(true);
  expect(mocks.reviewDelete).toHaveBeenCalledWith("product_id", "p1");
  expect(mocks.revalidatePath).toHaveBeenCalledWith(
    "/admin/catalogo",
    "layout",
  );
});

test("markReviewed reports a product that is not there, and rejects who is not an admin", async () => {
  mocks.current.mockResolvedValue({ data: null, error: null });
  expect((await markReviewed("NOPE")).ok).toBe(false);

  mocks.viewer = { kind: "guest" };
  expect((await markReviewed("41210")).ok).toBe(false);
  expect(mocks.reviewDelete).not.toHaveBeenCalled();
});

test("saveProduct sets, changes and clears the offer end without touching the sale price", async () => {
  mocks.current.mockResolvedValue({
    data: {
      id: "p1",
      sold_out: false,
      product_prices: {
        price: 1000,
        sale_price: 899.5,
        sale_until: "2026-12-01",
      },
    },
    error: null,
  });

  await saveProduct(form({ salePrice: "900", saleUntil: "2026-12-31" }));
  expect(saved()).toMatchObject({
    p_set_sale_price: false,
    p_set_sale_until: true,
    p_sale_until: "2026-12-31",
  });

  await saveProduct(form({ salePrice: "900", saleUntil: "" }));
  expect(saved()).toMatchObject({
    p_set_sale_until: true,
    p_sale_until: null,
  });

  await saveProduct(form({ salePrice: "900", saleUntil: "2026-12-01" }));
  expect(saved()).toMatchObject({
    p_set_sale_until: false,
    p_sale_until: null,
  });
});

test("saveProduct drops the offer end typed without a sale price", async () => {
  await saveProduct(form({ salePrice: "", saleUntil: "2026-12-31" }));

  expect(saved()).toMatchObject({
    p_set_sale_until: false,
    p_sale_until: null,
  });
});

test("saveProduct rejects an invalid offer end", async () => {
  const result = await saveProduct(
    form({ salePrice: "900", saleUntil: "2026-02-30" }),
  );

  expect(result).toMatchObject({
    ok: false,
    errors: { saleUntil: expect.any(String) },
  });
  expect(mocks.rpc).not.toHaveBeenCalled();
});
