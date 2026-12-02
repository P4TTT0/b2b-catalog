import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

// Only `next build` catches a client component that reaches server-only code (cookies, the session client), so a
// broken page can pass every other check. This walks the value imports of each client component instead.
const SRC = resolve(__dirname, "..");
const SERVER_ONLY = /from\s+["'](next\/headers|server-only)["']/;
const IMPORT = /^import\s+(?!type\s)[^;]*?from\s+["']([^"']+)["']/gm;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function resolveImport(from: string, specifier: string) {
  const base = specifier.startsWith("@/")
    ? join(SRC, specifier.slice(2))
    : specifier.startsWith(".")
      ? resolve(dirname(from), specifier)
      : null;
  if (!base) return null;
  const candidates = [".ts", ".tsx", "/index.ts", "/index.tsx"].map(
    (ext) => base + ext,
  );
  return candidates.find((path) => existsSync(path)) ?? null;
}

// The chain from `file` to a module that imports server-only code, or null. Server actions ("use server") are
// called through a reference, so their imports never reach the client.
function serverOnlyChain(
  file: string,
  seen = new Set<string>(),
): string[] | null {
  if (seen.has(file)) return null;
  seen.add(file);
  const text = readFileSync(file, "utf8");
  if (/^["']use server["']/.test(text)) return null;
  if (SERVER_ONLY.test(text)) return [file];
  for (const [, specifier] of text.matchAll(IMPORT)) {
    const target = resolveImport(file, specifier);
    const chain = target && serverOnlyChain(target, seen);
    if (chain) return [file, ...chain];
  }
  return null;
}

describe("client components", () => {
  it("never import server-only code", () => {
    const broken = sourceFiles(SRC)
      .filter((file) => /^["']use client["']/.test(readFileSync(file, "utf8")))
      .map((file) => serverOnlyChain(file))
      .filter((chain): chain is string[] => chain !== null)
      .map((chain) => chain.map((file) => relative(SRC, file)).join(" -> "));

    expect(broken).toEqual([]);
  });
});
