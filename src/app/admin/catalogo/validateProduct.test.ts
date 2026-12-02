import { describe, expect, it } from "vitest";

import {
  minQuantityError,
  snapMinQuantity,
  validateProduct,
  type ProductFields,
} from "./validateProduct";

const valid: ProductFields = {
  displayName: "Birome Bic Cristal",
  description: "Caja x 50",
  minQuantity: "10",
  step: "10",
  salePrice: "",
  newUntil: "",
  categoryId: "",
};

describe("validateProduct", () => {
  it("accepts the fields and trims them", () => {
    const result = validateProduct(
      { ...valid, displayName: "  Birome  ", newUntil: "2026-12-18" },
      { listPrice: 1000 },
    );
    expect(result).toEqual({
      ok: true,
      product: {
        displayName: "Birome",
        description: "Caja x 50",
        minQuantity: 10,
        step: 10,
        salePrice: null,
        newUntil: "2026-12-18",
        categoryId: null,
      },
    });
  });

  it("keeps the category chosen for the product and rejects anything that is not an id", () => {
    const id = "3f0c1c52-8d6e-4a52-9a66-0d6c9a4f1b10";
    expect(
      validateProduct({ ...valid, categoryId: ` ${id} ` }, { listPrice: null }),
    ).toMatchObject({ ok: true, product: { categoryId: id } });
    expect(
      validateProduct(
        { ...valid, categoryId: "escritura" },
        { listPrice: null },
      ),
    ).toMatchObject({
      ok: false,
      errors: { categoryId: expect.any(String) },
    });
  });

  it("turns blank texts and an empty sale price into none", () => {
    const result = validateProduct(
      { ...valid, displayName: " ", description: "" },
      { listPrice: null },
    );
    expect(result).toMatchObject({
      ok: true,
      product: { displayName: null, description: null, salePrice: null },
    });
  });

  it.each(["0", "-1", "1.5", "abc", "", "10000000000"])(
    "rejects %j as a quantity and as a step",
    (value) => {
      const result = validateProduct(
        { ...valid, minQuantity: value, step: value },
        { listPrice: null },
      );
      expect(result).toMatchObject({
        ok: false,
        errors: {
          minQuantity: expect.any(String),
          step: expect.any(String),
        },
      });
    },
  );

  it.each([
    ["10", "12"],
    ["15", "10"],
    ["1", "2"],
  ])("rejects a minimum of %s with a step of %s", (minQuantity, step) => {
    expect(
      validateProduct({ ...valid, minQuantity, step }, { listPrice: null }),
    ).toMatchObject({
      ok: false,
      errors: {
        minQuantity: `La cantidad mínima tiene que ser múltiplo de ${step}.`,
      },
    });
  });

  it("accepts a minimum that is several steps", () => {
    expect(
      validateProduct(
        { ...valid, minQuantity: "36", step: "12" },
        { listPrice: null },
      ),
    ).toMatchObject({ ok: true, product: { minQuantity: 36, step: 12 } });
  });

  it("accepts a sale price under the list price", () => {
    expect(
      validateProduct({ ...valid, salePrice: "999" }, { listPrice: 1000 }),
    ).toMatchObject({ ok: true, product: { salePrice: 999 } });
  });

  it.each(["1000", "1500", "0"])(
    "rejects the sale price %j: it must be under the list price and above 0",
    (salePrice) => {
      expect(
        validateProduct({ ...valid, salePrice }, { listPrice: 1000 }),
      ).toMatchObject({ ok: false, errors: { salePrice: expect.any(String) } });
    },
  );

  it("rejects a sale price when the product has no list price", () => {
    expect(
      validateProduct({ ...valid, salePrice: "100" }, { listPrice: null }),
    ).toMatchObject({ ok: false, errors: { salePrice: expect.any(String) } });
  });

  it.each(["2026-02-30", "18/12/2026", "2026-13-01", "tomorrow"])(
    "rejects %j as a date",
    (newUntil) => {
      expect(
        validateProduct({ ...valid, newUntil }, { listPrice: null }),
      ).toMatchObject({ ok: false, errors: { newUntil: expect.any(String) } });
    },
  );
});

describe("minQuantityError", () => {
  it("says nothing for a multiple or while a text is not a quantity yet", () => {
    expect(minQuantityError("24", "12")).toBeNull();
    expect(minQuantityError("", "12")).toBeNull();
    expect(minQuantityError("24", "0")).toBeNull();
    expect(minQuantityError("24", "abc")).toBeNull();
  });

  it("explains a minimum that is not a multiple", () => {
    expect(minQuantityError("10", "12")).toBe(
      "La cantidad mínima tiene que ser múltiplo de 12.",
    );
  });
});

describe("snapMinQuantity", () => {
  it("raises the minimum to the smallest multiple of the new step", () => {
    expect(snapMinQuantity("6", "12")).toBe("12");
    expect(snapMinQuantity("13", "12")).toBe("24");
  });

  it("leaves a minimum that already fits, and text that is not a number", () => {
    expect(snapMinQuantity("24", "12")).toBe("24");
    expect(snapMinQuantity("", "12")).toBe("");
    expect(snapMinQuantity("6", "")).toBe("6");
    expect(snapMinQuantity("6", "0")).toBe("6");
  });
});
