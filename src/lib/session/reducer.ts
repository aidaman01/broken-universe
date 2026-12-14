import { runDetectors } from "@/lib/coach/detectors";
import { selectNudge } from "@/lib/coach/select";
import { templateNudge } from "@/lib/coach/templates";
import type { Setup } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";
import { simulateRun } from "./create";
import type { Hypothesis, Nudge, ParsedHypothesis, Session } from "./types";

export type SessionAction =
  | { type: "run"; setup: Setup; timestamp: number }
  | { type: "submitHypothesis"; text: string; parsed: ParsedHypothesis; source: Hypothesis["source"] }
  | { type: "dismissNudge" }
  /** The AI worded the active nudge; replaces the template text if it is still the active nudge. */
  | { type: "nudgeWorded"; seq: number; text: string };

export function activeHypothesis(state: Session): Hypothesis | null {
  return state.hypotheses.at(-1) ?? null;
}

/** Run the detectors and, if the speaking rules allow, put a templated nudge on the coach card. */
function coach(state: Session, trigger: Nudge["trigger"]): Session {
  if (state.phase !== "experiment") return state;
  const world = getWorld(state.worldId);
  const detections = runDetectors({ world, runs: state.runs, hypothesis: activeHypothesis(state) });
  const chosen = selectNudge({ detections, runCount: state.runs.length, history: state.nudges, mode: state.mode, trigger });
  if (!chosen) return state;
  const seq = state.seq + 1;
  const nudge: Nudge = {
    ...chosen,
    atRun: state.runs.length,
    seq,
    text: templateNudge(chosen, world, state.runs.length),
    source: "template",
    trigger,
  };
  return { ...state, seq, nudges: [...state.nudges, nudge], activeNudge: nudge };
}

/** Pure session state machine: no React, no network, no randomness beyond the session seed. */
export function sessionReducer(state: Session, action: SessionAction): Session {
  switch (action.type) {
    case "run": {
      if (state.phase !== "experiment") return state;
      const run = simulateRun(state, state.runs.length + 1, action.setup, action.timestamp);
      return coach({ ...state, runs: [...state.runs, run] }, "run");
    }
    case "submitHypothesis": {
      if (state.phase !== "experiment") return state;
      const text = action.text.trim();
      if (!text) return state;
      const seq = state.seq + 1;
      const hypothesis: Hypothesis = { text, parsed: action.parsed, submittedAtRun: state.runs.length, seq, source: action.source };
      return coach({ ...state, seq, hypotheses: [...state.hypotheses, hypothesis] }, "hypothesis");
    }
    case "dismissNudge":
      return state.activeNudge ? { ...state, activeNudge: null } : state;
    case "nudgeWorded": {
      const active = state.activeNudge;
      if (!active || active.seq !== action.seq) return state;
      const worded: Nudge = { ...active, text: action.text, source: "ai" };
      return { ...state, activeNudge: worded, nudges: state.nudges.map((n) => (n.seq === action.seq ? worded : n)) };
    }
  }
}
