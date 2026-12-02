import { expect, test } from "vitest";

import { validateSettings } from "./validateSettings";

const valid = {
  email: "ventas@lionel.example",
  phone: "11 5555 0000",
  instagram: "lionel.distribuidora",
  minOrderNet: "130000",
};

test("valid fields give the settings, with the amount as a number", () => {
  expect(validateSettings(valid)).toEqual({
    ok: true,
    settings: {
      email: "ventas@lionel.example",
      phone: "11 5555 0000",
      instagram: "lionel.distribuidora",
      minOrderNet: 130000,
    },
  });
});

test("the fields are trimmed and a blank Instagram becomes none", () => {
  expect(
    validateSettings({
      email: "  ventas@lionel.example ",
      phone: " 11 5555 0000 ",
      instagram: "   ",
      minOrderNet: " 150000 ",
    }),
  ).toEqual({
    ok: true,
    settings: {
      email: "ventas@lionel.example",
      phone: "11 5555 0000",
      instagram: null,
      minOrderNet: 150000,
    },
  });
});

test.each([
  "",
  "ventas",
  "ventas@lionel",
  "a b@lionel.example",
  "a@@lionel.example",
  "a@b.com?bcc=x@evil.com",
  "a@b.com&cc=x",
  "a@b.com,c@d.com",
  "a@b.com;c@d.com",
  "<a@b.com>",
  'a@b.com"',
  "a@b.com%0Abcc",
])("the email %j is rejected", (email) => {
  const result = validateSettings({ ...valid, email });
  expect(result.ok).toBe(false);
  expect(!result.ok && Object.keys(result.errors)).toEqual(["email"]);
});

test.each(["", "   ", "1".repeat(31)])("the phone %j is rejected", (phone) => {
  const result = validateSettings({ ...valid, phone });
  expect(result.ok).toBe(false);
  expect(!result.ok && Object.keys(result.errors)).toEqual(["phone"]);
});

test.each([
  "@lionel.distribuidora",
  "https://www.instagram.com/lionel/",
  "lionel distribuidora",
  "a".repeat(31),
])("the Instagram value %j is rejected", (instagram) => {
  const result = validateSettings({ ...valid, instagram });
  expect(result.ok).toBe(false);
  expect(!result.ok && Object.keys(result.errors)).toEqual(["instagram"]);
});

test.each([
  "",
  "0",
  "0.00",
  "-5",
  "abc",
  "1.234",
  "1,5",
  "150000.50",
  "12345678901",
])("the minimum order %j is rejected", (minOrderNet) => {
  const result = validateSettings({ ...valid, minOrderNet });
  expect(result.ok).toBe(false);
  expect(!result.ok && Object.keys(result.errors)).toEqual(["minOrderNet"]);
});

test("every wrong field is reported at once", () => {
  const result = validateSettings({
    email: "x",
    phone: "",
    instagram: "@x",
    minOrderNet: "0",
  });
  expect(!result.ok && Object.keys(result.errors)).toEqual([
    "email",
    "phone",
    "instagram",
    "minOrderNet",
  ]);
});

test("the largest amount the column holds is accepted and leading zeros are ignored", () => {
  expect(validateSettings({ ...valid, minOrderNet: "9999999999" })).toEqual({
    ok: true,
    settings: expect.objectContaining({ minOrderNet: 9999999999 }),
  });
  expect(validateSettings({ ...valid, minOrderNet: "0001" })).toEqual({
    ok: true,
    settings: expect.objectContaining({ minOrderNet: 1 }),
  });
});
