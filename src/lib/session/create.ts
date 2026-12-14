import { activeLaw, pickSessionLaw } from "@/lib/laws/registry";
import { deriveRng, newSeed } from "@/lib/rng";
import type { ActiveLaw, Setup, WorldId } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";
import type { Mode, Run, Session } from "./types";

/** Simulate run `number` of a session. Noise comes from its own stream, so replays are exact. */
export function simulateRun(session: Pick<Session, "seed" | "worldId" | "lawId" | "lawParams">, number: number, setup: Setup, timestamp: number, example = false): Run {
  const world = getWorld(session.worldId);
  const result = world.simulate(setup, sessionLaw(session), deriveRng(session.seed, "noise", number));
  return { number, setup, outputs: result.outputs, valid: result.valid, timestamp, example };
}

export function sessionLaw(session: Pick<Session, "lawId" | "lawParams">): ActiveLaw {
  return activeLaw(session.lawId, session.lawParams);
}

export function createSession(worldId: WorldId, opts: { seed?: number; now?: number; fromChallenge?: boolean } = {}): Session {
  const seed = opts.seed ?? newSeed();
  const { lawId, params } = pickSessionLaw(worldId, deriveRng(seed, "law"), deriveRng(seed, "control"));
  return {
    version: 1,
    seed,
    worldId,
    lawId,
    lawParams: params,
    mode: "normal" as Mode,
    phase: "experiment",
    runs: [],
    hypotheses: [],
    nudges: [],
    activeNudge: null,
    finalTest: null,
    statementGrade: null,
    seq: 0,
    createdAt: opts.now ?? Date.now(),
    ...(opts.fromChallenge ? { fromChallenge: true } : {}),
  };
}
