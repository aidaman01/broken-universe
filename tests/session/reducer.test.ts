import { describe, expect, it } from "vitest";
import { createSession } from "@/lib/session/create";
import { sessionReducer } from "@/lib/session/reducer";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import { getWorld } from "@/lib/sim/worlds";

describe("session basics", () => {
  it("creates a session with a random law for the world", () => {
    const s = createSession("drop-tower", { seed: 1234, now: 0 });
    // A broken Drop Tower law, or now and then the control world C0.
    expect(["D1", "D2", "D3", "C0"]).toContain(s.lawId);
    expect(s.phase).toBe("experiment");
    expect(s.runs).toEqual([]);
  });

  it("two fresh sessions usually differ in law or constants", () => {
    const keys = new Set(
      Array.from({ length: 20 }, (_, i) => {
        const s = createSession("drop-tower", { seed: 500 + i, now: 0 });
        return `${s.lawId}:${JSON.stringify(s.lawParams)}`;
      }),
    );
    expect(keys.size).toBe(20);
    const laws = new Set(Array.from({ length: 20 }, (_, i) => createSession("drop-tower", { seed: 900 + i }).lawId));
    expect(laws.size).toBeGreaterThan(1);
  });

  it("logs numbered runs with noise that replays exactly from the seed", () => {
    let a = createSession("drop-tower", { seed: 77, now: 0 });
    let b = createSession("drop-tower", { seed: 77, now: 0 });
    for (let i = 0; i < 3; i++) {
      a = sessionReducer(a, { type: "run", setup: DEFAULT_SETUP, timestamp: i });
      b = sessionReducer(b, { type: "run", setup: DEFAULT_SETUP, timestamp: i });
    }
    expect(a.runs.map((r) => r.number)).toEqual([1, 2, 3]);
    expect(a.runs.map((r) => r.outputs)).toEqual(b.runs.map((r) => r.outputs));
    // Same setup, different noise on each run.
    expect(new Set(a.runs.map((r) => r.outputs.fallTime)).size).toBe(3);
    const world = getWorld("drop-tower");
    expect(world.outputs.every((o) => a.runs[0]!.outputs[o] !== undefined)).toBe(true);
  });
});
