import type { ControlId, LawId, LawParams, OutputId, Outputs, Setup, WorldId } from "@/lib/sim/types";

export type Run = {
  number: number;
  setup: Setup;
  outputs: Outputs;
  /** False when the run has no measurable result (the ramp block did not slide). */
  valid: boolean;
  timestamp: number;
  /** True for judge-mode preloaded runs. */
  example: boolean;
};

export type Relation = "positive" | "negative" | "none" | "differs" | "unclear";

export type ParsedHypothesis = {
  variable: ControlId | null;
  outcome: OutputId | null;
  relation: Relation;
  value?: string;
  testable: boolean;
  reason: string;
};

export type Hypothesis = {
  text: string;
  parsed: ParsedHypothesis;
  /** Number of runs in the log when the claim was submitted. */
  submittedAtRun: number;
  /** Event order across hypotheses and nudges. */
  seq: number;
  source: "ai" | "rules";
};

export type DetectorId =
  | "CLAIM_CONTRADICTED"
  | "MULTI_CHANGE"
  | "FEW_VALUES"
  | "NO_REPEAT"
  | "NARROW_RANGE"
  | "UNTESTED"
  | "NO_CLAIM";

/** What a detector found: everything a template or the AI needs to word the question. */
export type Detection = {
  id: DetectorId;
  /** Run numbers the nudge may cite. */
  runs: number[];
  /** Controls involved (changed controls, narrow control, untested control, claimed variable). */
  controls: ControlId[];
  /** Distinct values tested, for FEW_VALUES. */
  valueCount?: number;
};

export type Nudge = Detection & {
  /** Number of runs in the log when the nudge was shown. */
  atRun: number;
  seq: number;
  text: string;
  source: "ai" | "template";
  trigger: "run" | "hypothesis";
};

export type Phase = "experiment" | "finalTest" | "report";
export type Mode = "normal" | "judge";

export type FinalTestItem = {
  setup: Setup;
  prediction: number | null;
  truth: number;
  correct: boolean;
};

export type FinalTest = {
  setups: Setup[];
  items?: FinalTestItem[];
  correct?: number;
  passed?: boolean;
  statement?: string;
  /** When the predictions were submitted (ms), for the challenge race time. */
  submittedAt?: number;
};

export type StatementGrade = { match: "yes" | "partly" | "no"; feedback: string };

export type Session = {
  version: 1;
  seed: number;
  worldId: WorldId;
  lawId: LawId;
  lawParams: LawParams;
  mode: Mode;
  phase: Phase;
  runs: Run[];
  hypotheses: Hypothesis[];
  nudges: Nudge[];
  /** The nudge on the coach card, or null once dismissed. */
  activeNudge: Nudge | null;
  finalTest: FinalTest | null;
  statementGrade: StatementGrade | null;
  /** Monotonic counter for ordering hypotheses and nudges. */
  seq: number;
  createdAt: number;
  /** True when the session was started from a challenge link (a classmate's seed). */
  fromChallenge?: boolean;
};
