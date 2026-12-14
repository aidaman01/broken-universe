import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The visual effects (src/fx) must stay removable: delete the folder and two lines in the root layout,
 * and nothing else changes. This file reads source text only, so it also passes once src/fx is gone.
 */

const SRC = resolve(__dirname, "../../src");
const FX = join(SRC, "fx");
const LAYOUT = "app/layout.tsx";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const rel = (path: string) => relative(SRC, path).replace(/\\/g, "/");
const imports = (text: string) => [...text.matchAll(/(?:from\s+|import\s+)["']([^"']+)["']/g)].map((m) => m[1]!);

describe("src/fx can be removed without touching the app", () => {
  it("only the root layout imports from src/fx", () => {
    const users = sourceFiles(SRC)
      .filter((f) => !rel(f).startsWith("fx/"))
      .filter((f) => imports(readFileSync(f, "utf8")).some((spec) => spec === "@/fx" || spec.startsWith("@/fx/")))
      .map(rel);
    expect(users.every((f) => f === LAYOUT)).toBe(true);
  });

  it.skipIf(!existsSync(FX))("src/fx imports nothing from the app", () => {
    const allowed = (spec: string) => spec.startsWith(".") || spec === "react" || spec === "next/navigation";
    const offenders = sourceFiles(FX).flatMap((f) =>
      imports(readFileSync(f, "utf8"))
        .filter((spec) => !allowed(spec))
        .map((spec) => `${rel(f)} imports ${spec}`),
    );
    expect(offenders).toEqual([]);
  });
});
