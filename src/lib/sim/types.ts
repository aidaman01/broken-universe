import type { Rng } from "@/lib/rng";

export const G0 = 9.8;

export type WorldId = "drop-tower" | "pendulum" | "ramp";

export type Colour = "red" | "blue" | "green";
export type Size = "small" | "large";

export type NumericControlId = "mass" | "height" | "length" | "releaseAngle" | "rampAngle";
export type CategoricalControlId = "colour" | "size";
export type ControlId = NumericControlId | CategoricalControlId;

/**
 * Every setup carries all controls. A world only shows and varies its own controls (World.controls);
 * the rest keep their defaults and are ignored by that world's physics.
 */
export type Setup = {
  mass: number;
  height: number;
  length: number;
  releaseAngle: number;
  rampAngle: number;
  colour: Colour;
  size: Size;
};

export type OutputId = "fallTime" | "impactSpeed" | "period" | "slideTime";
export type Outputs = Partial<Record<OutputId, number>>;

/** One animation frame: x is the world's coordinate (height in m, angle in rad, distance in m). */
export type Frame = { t: number; x: number };

export type SimResult = {
  /** False when there is no measurable result (the ramp block does not slide). */
  valid: boolean;
  outputs: Outputs;
  trajectory: Frame[];
};

/** Context handed to law hooks at each integration step. */
export type LawContext = {
  t: number;
  /** World coordinate: Drop Tower height above ground (m); Pendulum angle (rad); Ramp distance travelled (m). */
  x: number;
  /** Rate of change of x (m/s or rad/s). */
  v: number;
  setup: Setup;
  params: LawParams;
};

export type LawId = "D1" | "D2" | "D3" | "P1" | "P2" | "P3" | "R1" | "R2" | "R3" | "C0";
export type LawParams = Record<string, number | string>;

export interface Law {
  id: LawId;
  /** "any" for the control world C0, which can appear in every world. */
  worldId: WorldId | "any";
  /** One-line description for developers and tests. Never shown before the final test. */
  summary: string;
  /** The control the law bends. null for C0, where nothing is bent. */
  relevantControl: ControlId | null;
  /** Controls with no effect under both normal physics and this law. */
  decoys: readonly ControlId[];
  /** For categorical laws: the parameter key holding the special category (e.g. "colour"). */
  specialParam?: string;
  sampleParams(rng: Rng): LawParams;
  revealText(params: LawParams): string;
  /** Drop Tower and Pendulum: gravitational acceleration (m/s²). */
  gravity?(ctx: LawContext): number;
  /** Ramp: coefficient of friction. */
  friction?(ctx: LawContext): number;
}

/** One of the nine broken laws: it belongs to one world and bends one control. */
export type BrokenLaw = Law & { worldId: WorldId; relevantControl: ControlId };

/** A law with its sampled constants. null means normal physics. */
export type ActiveLaw = { law: Law; params: LawParams } | null;

export interface World {
  id: WorldId;
  name: string;
  briefing: string;
  controls: readonly ControlId[];
  outputs: readonly OutputId[];
  primaryOutput: OutputId;
  /** Without an rng the result is noiseless (used by the final test and the tests). */
  simulate(setup: Setup, active: ActiveLaw, rng?: Rng): SimResult;
}
