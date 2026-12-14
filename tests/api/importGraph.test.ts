import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(__dirname, "../../src");

/** Resolve an import specifier from a file to a source file path, or null for packages. */
function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")]) {
    if (existsSync(candidate) && candidate.match(/\.tsx?$/)) return candidate;
  }
  return null;
}

function importGraph(entry: string): Set<string> {
  const seen = new Set<string>();
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/(?:import|export)\s[^"']*?from\s+["']([^"']+)["']|import\s+["']([^"']+)["']/g)) {
      const target = resolveImport(file, m[1] ?? m[2]!);
      if (target) stack.push(target);
    }
  }
  return seen;
}

describe("invariant 2: the AI routes cannot reach the hidden-law code", () => {
  it.each(["app/api/coach/route.ts", "app/api/hypothesis/route.ts"])("%s does not import the law registry or the session", (route) => {
    const files = [...importGraph(join(SRC, route))].map((f) => f.replace(/\\/g, "/"));
    expect(files.length).toBeGreaterThan(3);
    expect(files.some((f) => f.includes("/lib/laws/"))).toBe(false);
    expect(files.some((f) => f.includes("/lib/session/create") || f.includes("/lib/finalTest"))).toBe(false);
  });
});
