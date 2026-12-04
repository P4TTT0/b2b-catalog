import { expect, test } from "vitest";

import { whatsappUrl } from "./siteSettings";

test.each([
  ["11 5555 0000"],
  ["011 5555-0000"],
  ["(011) 5555 0000"],
  ["+54 11 5555 0000"],
  ["+54 9 11 5555 0000"],
])("whatsappUrl turns %s into the international mobile form", (phone) => {
  expect(whatsappUrl(phone)).toBe("https://wa.me/5491155550000");
});
