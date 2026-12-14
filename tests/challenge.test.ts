import { describe, expect, it } from "vitest";
import { challengePath, decodeChallenge, encodeChallenge, readLabRequest } from "@/lib/challenge";
import { newSeed } from "@/lib/rng";
import { createSession } from "@/lib/session/create";
import { createJudgeSession } from "@/lib/session/judge";
import { sessionReducer, type SessionAction } from "@/lib/session/reducer";
import type { Session } from "@/lib/session/types";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import type { WorldId } from "@/lib/sim/types";

const params = (q: string) => new URLSearchParams(q);
const apply = (s: Session, ...actions: SessionAction[]) => actions.reduce(sessionReducer, s);

describe("challenge codes", () => {
  it("round-trip every kind of seed", () => {
    const seeds = [0, 1, 144, 2024, 0x7fffffff, 0x80000000, 0xffffffff, ...Array.from({ length: 500 }, () => newSeed())];
    for (const seed of seeds) {
      const code = encodeChallenge(seed);
      expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
      expect(decodeChallenge(code)).toBe(seed);
    }
  });

  it("forgive case, missing dashes and look-alike letters", () => {
    const code = encodeChallenge(123456789);
    expect(decodeChallenge(code.toLowerCase())).toBe(123456789);
    expect(decodeChallenge(code.replace("-", ""))).toBe(123456789);
    expect(decodeChallenge(` ${code} `)).toBe(123456789);
  });

  it("reject malformed codes and catch most typos", () => {
    for (const bad of [null, "", "ABC", "ABCD-EFGH-IJ", "ABCD-EFG!", "UUUU-UUUU"]) expect(decodeChallenge(bad)).toBeNull();
    const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    let caught = 0;
    let tried = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const code = encodeChallenge(seed * 7919).replace("-", "");
      const pos = seed % 7;
      const swapped = alphabet[(alphabet.indexOf(code[pos]!) + 1 + (seed % 30)) % 32]!;
      const typo = code.slice(0, pos) + swapped + code.slice(pos + 1);
      tried++;
      if (decodeChallenge(typo) === null) caught++;
    }
    expect(caught / tried).toBeGreaterThan(0.9);
  });

  it("do not reveal the seed or the law in readable form", () => {
    // Neighbouring seeds give unrelated codes, so the code is not a counter or the seed in disguise.
    const a = encodeChallenge(1000).replace("-", "");
    const b = encodeChallenge(1001).replace("-", "");
    expect([...a].filter((ch, i) => ch === b[i]).length).toBeLessThan(4);
    for (const worldId of ["drop-tower", "pendulum", "ramp"] as WorldId[]) {
      for (let seed = 1; seed <= 40; seed++) {
        const s = createSession(worldId, { seed: seed * 104729, now: 0 });
        const path = challengePath(worldId, s.seed);
        const query = path.split("?")[1]!;
        // The only parameter is the code: no law id, constants, colours or the plain seed.
        expect([...new URLSearchParams(query).keys()]).toEqual(["challenge"]);
        expect(query).not.toContain(s.lawId);
        expect(query).not.toContain(String(s.seed));
        for (const value of Object.values(s.lawParams)) expect(query.toLowerCase()).not.toContain(String(value).toLowerCase().slice(0, 4));
      }
    }
  });
});

describe("challenge sessions", () => {
  it("give a classmate the same law, constants, noise and final test", () => {
    for (const worldId of ["drop-tower", "pendulum", "ramp"] as WorldId[]) {
      const mine = createSession(worldId, { now: 0 });
      const req = readLabRequest(params(challengePath(worldId, mine.seed).split("?")[1]!), worldId);
      expect(req).toEqual({ mode: "normal", challengeSeed: mine.seed, badChallenge: false });
      const theirs = createSession(worldId, { seed: req.challengeSeed!, now: 5, fromChallenge: true });
      expect(theirs.fromChallenge).toBe(true);
      expect(theirs.lawId).toBe(mine.lawId);
      expect(theirs.lawParams).toEqual(mine.lawParams);

      const setup = { ...DEFAULT_SETUP, rampAngle: 40 };
      const run: SessionAction = { type: "run", setup, timestamp: 0 };
      expect(apply(theirs, run).runs[0]!.outputs).toEqual(apply(mine, run).runs[0]!.outputs);
    }
  });

  it("record the race: runs and time from opening the link to submitting", () => {
    let s = createSession("drop-tower", { seed: 4242, now: 1_000, fromChallenge: true });
    for (const height of [5, 10, 20, 30, 40]) s = apply(s, { type: "run", setup: { ...DEFAULT_SETUP, height }, timestamp: 0 });
    s = apply(s, { type: "submitHypothesis", text: "x", parsed: { variable: "height", outcome: "fallTime", relation: "positive", testable: true, reason: "r" }, source: "rules" });
    s = apply(s, { type: "startFinalTest" }, { type: "submitFinalTest", predictions: [1, 1, 1], statement: "", timestamp: 61_000 });
    expect(s.finalTest!.submittedAt! - s.createdAt).toBe(60_000);
  });

  it("flag a broken code and fall back to a normal session", () => {
    expect(readLabRequest(params("challenge=NOPE"), "ramp")).toEqual({ mode: "normal", challengeSeed: null, badChallenge: true });
    expect(readLabRequest(params(""), "ramp")).toEqual({ mode: "normal", challengeSeed: null, badChallenge: false });
  });

  it("leave judge mode exactly as it was", () => {
    const code = encodeChallenge(999);
    expect(readLabRequest(params("mode=judge"), "drop-tower")).toEqual({ mode: "judge", challengeSeed: null, badChallenge: false });
    // Judge mode wins over a challenge code, and the judge flag still means nothing outside Drop Tower.
    expect(readLabRequest(params(`mode=judge&challenge=${code}`), "drop-tower").mode).toBe("judge");
    expect(readLabRequest(params(`mode=judge&challenge=${code}`), "drop-tower").challengeSeed).toBeNull();
    expect(readLabRequest(params("mode=judge"), "pendulum").mode).toBe("normal");
    const judge = createJudgeSession(0);
    expect(judge.lawId).toBe("D1");
    expect(judge.fromChallenge).toBeUndefined();
  });
});
