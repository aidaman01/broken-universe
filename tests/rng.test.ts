import { describe, expect, it } from "vitest";
import { createRng, deriveRng, hashParts, newSeed } from "@/lib/rng";

describe("rng", () => {
  it("is deterministic for a seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it("differs between seeds", () => {
    expect(createRng(1).next()).not.toBe(createRng(2).next());
  });

  it("keeps uniform, int and pick in range", () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const u = rng.uniform(10, 30);
      expect(u).toBeGreaterThanOrEqual(10);
      expect(u).toBeLessThan(30);
      const n = rng.int(3);
      expect([0, 1, 2]).toContain(n);
      expect(["a", "b"]).toContain(rng.pick(["a", "b"]));
    }
  });

  it("produces a standard normal from gaussian()", () => {
    const rng = createRng(123);
    const n = 20000;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const g = rng.gaussian();
      sum += g;
      sumSq += g * g;
    }
    const mean = sum / n;
    const sd = Math.sqrt(sumSq / n - mean * mean);
    expect(Math.abs(mean)).toBeLessThan(0.03);
    expect(Math.abs(sd - 1)).toBeLessThan(0.03);
  });

  it("derives independent, repeatable streams", () => {
    expect(deriveRng(5, "noise", 1).next()).toBe(deriveRng(5, "noise", 1).next());
    expect(deriveRng(5, "noise", 1).next()).not.toBe(deriveRng(5, "noise", 2).next());
    expect(hashParts("ab", "c")).not.toBe(hashParts("a", "bc"));
  });

  it("makes a 32-bit seed from crypto", () => {
    const s = newSeed();
    expect(Number.isInteger(s)).toBe(true);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThan(2 ** 32);
  });
});
