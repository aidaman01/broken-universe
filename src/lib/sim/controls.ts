import type { CategoricalControlId, Colour, ControlId, NumericControlId, OutputId, Setup, Size } from "./types";

export type NumericControlDef = {
  id: NumericControlId;
  kind: "numeric";
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
};

export type CategoricalControlDef = {
  id: CategoricalControlId;
  kind: "categorical";
  label: string;
  options: readonly string[];
};

export type ControlDef = NumericControlDef | CategoricalControlDef;

export const COLOURS: readonly Colour[] = ["red", "blue", "green"];
export const SIZES: readonly Size[] = ["small", "large"];

export const CONTROLS: { [K in ControlId]: K extends NumericControlId ? NumericControlDef : CategoricalControlDef } = {
  mass: { id: "mass", kind: "numeric", label: "Mass", unit: "kg", min: 0.5, max: 5, step: 0.1 },
  height: { id: "height", kind: "numeric", label: "Height", unit: "m", min: 1, max: 50, step: 1 },
  length: { id: "length", kind: "numeric", label: "Length", unit: "m", min: 0.2, max: 3, step: 0.1 },
  releaseAngle: { id: "releaseAngle", kind: "numeric", label: "Release angle", unit: "°", min: 5, max: 60, step: 1 },
  rampAngle: { id: "rampAngle", kind: "numeric", label: "Ramp angle", unit: "°", min: 5, max: 60, step: 1 },
  colour: { id: "colour", kind: "categorical", label: "Colour", options: COLOURS },
  size: { id: "size", kind: "categorical", label: "Size", options: SIZES },
};

export function controlDef(id: ControlId): ControlDef {
  return CONTROLS[id];
}

export function isNumericControl(id: ControlId): id is NumericControlId {
  return CONTROLS[id].kind === "numeric";
}

export const DEFAULT_SETUP: Setup = {
  mass: 1,
  height: 10,
  length: 1,
  releaseAngle: 10,
  rampAngle: 30,
  colour: "red",
  size: "small",
};

export type OutputDef = { id: OutputId; label: string; unit: string; decimals: number };

export const OUTPUTS: Record<OutputId, OutputDef> = {
  fallTime: { id: "fallTime", label: "Fall time", unit: "s", decimals: 2 },
  impactSpeed: { id: "impactSpeed", label: "Impact speed", unit: "m/s", decimals: 1 },
  period: { id: "period", label: "Period", unit: "s", decimals: 2 },
  slideTime: { id: "slideTime", label: "Slide time", unit: "s", decimals: 2 },
};

export const DEG = Math.PI / 180;
