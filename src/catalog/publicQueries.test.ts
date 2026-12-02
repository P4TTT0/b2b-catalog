import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "vitest";

// The admin's session reads products that are not active (RLS lets it), and the public pages run with that same
// session when the admin browses the site. Every public query must filter them out itself.
const SRC = path.resolve(__dirname, "..");

function sourceFiles() {
  return readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => !file.startsWith("app/admin/"));
}

test("every public query on products filters the active ones", () => {
  const unfiltered: string[] = [];
  let found = 0;

  for (const file of sourceFiles()) {
    const text = readFileSync(path.join(SRC, file), "utf8");
    for (const match of text.matchAll(/\.from\(\s*"products"\s*\)/g)) {
      found++;
      // The statement ends at the first semicolon.
      const statement = text.slice(match.index, text.indexOf(";", match.index));
      if (!/\.eq\(\s*"is_active"\s*,\s*true\s*\)/.test(statement)) {
        unfiltered.push(file);
      }
    }
  }

  expect(found).toBeGreaterThan(0);
  expect(unfiltered).toEqual([]);
});
