/**
 * Seeded randomness. Every random choice in a session (which law, its constants, measurement noise)
 * comes from the session seed, so a session can be replayed exactly from its seed and run numbers.
 */

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  /** Uniform in [min, max). */
  uniform(min: number, max: number): number;
  /** Integer in [0, n). */
  int(n: number): number;
  /** Normal distribution (Box–Muller). */
  gaussian(mean?: number, sd?: number): number;
  pick<T>(items: readonly T[]): T;
}

/** mulberry32: small, fast, good enough for a simulation game. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng: Rng = {
    next,
    uniform: (min, max) => min + (max - min) * next(),
    int: (n) => Math.floor(next() * n),
    gaussian: (mean = 0, sd = 1) => {
      const u1 = 1 - next(); // (0, 1], avoids log(0)
      const u2 = next();
      return mean + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    },
    pick: (items) => {
      if (items.length === 0) throw new Error("pick from empty list");
      return items[Math.floor(next() * items.length)]!;
    },
  };
  return rng;
}

/** FNV-1a hash over the parts, used to derive independent streams from one seed. */
export function hashParts(...parts: ReadonlyArray<number | string>): number {
  let h = 0x811c9dc5;
  for (const part of parts) {
    const s = String(part);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= 0x1f; // separator so ("ab","c") differs from ("a","bc")
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** An independent stream, e.g. deriveRng(seed, "noise", runNumber). */
export function deriveRng(seed: number, ...parts: ReadonlyArray<number | string>): Rng {
  return createRng(hashParts(seed, ...parts));
}

/** A fresh session seed from the platform's cryptographic RNG. */
export function newSeed(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0]!;
}
