import { DEFAULT_SETUP } from "@/lib/sim/controls";
import type { LawParams, Setup } from "@/lib/sim/types";
import { simulateRun } from "./create";
import type { Session } from "./types";

/**
 * Judge mode: the same Drop Tower session every time. Law D1 with L = 20 m, and a seed whose
 * measurement noise makes example runs 1 and 2 (1 kg and 5 kg from 10 m) differ by less than 1%,
 * so the coach can show that "heavier balls fall faster" is contradicted by the log.
 * The seed was found by searching (see tests/session/judge.test.ts, which checks the property).
 */
export const JUDGE_SEED = 144;
export const JUDGE_LAW = { lawId: "D1", params: { L: 20 } as LawParams } as const;
export const JUDGE_RUNS_NEEDED = 3;

export const JUDGE_EXAMPLE_SETUPS: readonly Setup[] = [
  { ...DEFAULT_SETUP, mass: 1, height: 10, colour: "red", size: "small" },
  { ...DEFAULT_SETUP, mass: 5, height: 10, colour: "red", size: "small" },
  { ...DEFAULT_SETUP, mass: 1, height: 10, colour: "blue", size: "small" },
];

export const JUDGE_BANNER = "Judge mode: the hidden law is fixed so you can try the whole loop in about 60 seconds.";

export function createJudgeSession(now = Date.now(), seed = JUDGE_SEED): Session {
  const base = {
    seed,
    worldId: "drop-tower" as const,
    lawId: JUDGE_LAW.lawId,
    lawParams: { ...JUDGE_LAW.params },
  };
  return {
    version: 1,
    ...base,
    mode: "judge",
    phase: "experiment",
    runs: JUDGE_EXAMPLE_SETUPS.map((setup, i) => simulateRun(base, i + 1, setup, now, true)),
    hypotheses: [],
    nudges: [],
    activeNudge: null,
    finalTest: null,
    statementGrade: null,
    seq: 0,
    createdAt: now,
  };
}
