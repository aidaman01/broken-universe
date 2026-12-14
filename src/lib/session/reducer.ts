import type { Setup } from "@/lib/sim/types";
import { simulateRun } from "./create";
import type { Session } from "./types";

export type SessionAction = { type: "run"; setup: Setup; timestamp: number };

/** Pure session state machine: no React, no network, no randomness beyond the session seed. */
export function sessionReducer(state: Session, action: SessionAction): Session {
  switch (action.type) {
    case "run": {
      if (state.phase !== "experiment") return state;
      const run = simulateRun(state, state.runs.length + 1, action.setup, action.timestamp);
      return { ...state, runs: [...state.runs, run] };
    }
  }
}
