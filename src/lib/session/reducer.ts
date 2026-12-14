import { runDetectors } from "@/lib/coach/detectors";
import { selectNudge } from "@/lib/coach/select";
import { templateNudge } from "@/lib/coach/templates";
import type { Setup } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";
import { generateFinalTest, scoreFinalTest } from "@/lib/finalTest";
import { sessionLaw, simulateRun } from "./create";
import type { Hypothesis, Nudge, ParsedHypothesis, Session, StatementGrade } from "./types";

export type SessionAction =
  | { type: "run"; setup: Setup; timestamp: number }
  | { type: "submitHypothesis"; text: string; parsed: ParsedHypothesis; source: Hypothesis["source"] }
  | { type: "dismissNudge" }
  /** The AI worded the active nudge; replaces the template text if it is still the active nudge. */
  | { type: "nudgeWorded"; seq: number; text: string }
  | { type: "startFinalTest" }
  | { type: "submitFinalTest"; predictions: (number | null)[]; statement: string; timestamp?: number }
  | { type: "setGrade"; grade: StatementGrade };

/** Runs needed before the final test (example runs don't count): 5, or 3 in judge mode. */
export function runsNeeded(state: Session): number {
  return state.mode === "judge" ? 3 : 5;
}

export function studentRunCount(state: Session): number {
  return state.runs.filter((r) => !r.example).length;
}

export function canStartFinalTest(state: Session): boolean {
  return state.phase === "experiment" && studentRunCount(state) >= runsNeeded(state) && state.hypotheses.length > 0;
}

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
    case "startFinalTest": {
      if (!canStartFinalTest(state)) return state;
      const world = getWorld(state.worldId);
      const setups = generateFinalTest(world, sessionLaw(state), state.seed, state.runs.map((r) => r.setup));
      // The coach is silent during the final test.
      return { ...state, phase: "finalTest", activeNudge: null, finalTest: { setups } };
    }
    case "submitFinalTest": {
      if (state.phase !== "finalTest" || !state.finalTest) return state;
      const world = getWorld(state.worldId);
      const { items, correct, passed } = scoreFinalTest(world, sessionLaw(state), state.finalTest.setups, action.predictions);
      return {
        ...state,
        phase: "report",
        finalTest: {
          ...state.finalTest,
          items,
          correct,
          passed,
          statement: action.statement.trim(),
          ...(action.timestamp !== undefined ? { submittedAt: action.timestamp } : {}),
        },
      };
    }
    case "setGrade":
      return state.phase === "report" ? { ...state, statementGrade: action.grade } : state;
  }
}
