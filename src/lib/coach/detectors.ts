/**
 * Inquiry detectors: code that spots weak moves in the student's method.
 * They look only at the run log and the student's claim, never at the hidden law.
 */
import type { Detection, DetectorId, Hypothesis, Run } from "@/lib/session/types";
import { CONTROLS, isNumericControl } from "@/lib/sim/controls";
import type { ControlId, Setup, World } from "@/lib/sim/types";

export const DETECTOR_ORDER: readonly DetectorId[] = [
  "CLAIM_CONTRADICTED",
  "MULTI_CHANGE",
  "FEW_VALUES",
  "NO_REPEAT",
  "NARROW_RANGE",
  "UNTESTED",
  "NO_CLAIM",
];

export type DetectorContext = {
  world: World;
  runs: Run[];
  /** The active (latest) hypothesis, if any. */
  hypothesis: Hypothesis | null;
};

/** Numeric values differ if they are more than 1% apart (relative to the larger). */
export function numericDiffers(a: number, b: number, tolerance = 0.01): boolean {
  const scale = Math.max(Math.abs(a), Math.abs(b));
  return scale === 0 ? false : Math.abs(a - b) / scale > tolerance;
}

export function controlDiffers(id: ControlId, a: Setup, b: Setup): boolean {
  return isNumericControl(id) ? numericDiffers(a[id], b[id]) : a[id] !== b[id];
}

export function changedControls(world: World, a: Setup, b: Setup): ControlId[] {
  return world.controls.filter((id) => controlDiffers(id, a, b));
}

export function sameSetup(world: World, a: Setup, b: Setup): boolean {
  return world.controls.every((id) => (isNumericControl(id) ? Math.abs(a[id] - b[id]) < 1e-9 : a[id] === b[id]));
}

function primary(world: World, run: Run): number | null {
  if (!run.valid) return null;
  return run.outputs[world.primaryOutput] ?? null;
}

function distinctValues(world: World, runs: Run[], id: ControlId): (number | string)[] {
  const step = isNumericControl(id) ? CONTROLS[id].step : 0;
  const seen = new Map<string, number | string>();
  for (const r of runs) {
    const v = r.setup[id];
    const key = typeof v === "number" ? (Math.round(v / step) * step).toFixed(4) : v;
    seen.set(key, v);
  }
  return [...seen.values()];
}

/** MULTI_CHANGE: the last run changed 2+ controls from the run before and the result moved more than 5%. */
export function detectMultiChange({ world, runs }: DetectorContext): Detection | null {
  if (runs.length < 2) return null;
  const prev = runs[runs.length - 2]!;
  const last = runs[runs.length - 1]!;
  const changed = changedControls(world, prev.setup, last.setup);
  if (changed.length < 2) return null;
  const a = primary(world, prev);
  const b = primary(world, last);
  const moved = a === null || b === null ? a !== b : Math.abs(b - a) / a > 0.05;
  if (!moved) return null;
  return { id: "MULTI_CHANGE", runs: [prev.number, last.number], controls: changed };
}

/** Smallest change in a numeric claimed variable that counts as a real test of the claim: 10% of its range. */
const MIN_CLAIM_SPAN = 0.1;

/**
 * CLAIM_CONTRADICTED: a pair of runs that differ only in the claimed variable (others within 1%)
 * shows the opposite of the claim. Returns the first such pair in run order.
 */
export function detectClaimContradicted({ world, runs, hypothesis }: DetectorContext): Detection | null {
  const parsed = hypothesis?.parsed;
  if (!parsed || !parsed.variable || parsed.relation === "unclear") return null;
  const variable = parsed.variable;
  if (!world.controls.includes(variable)) return null;
  const others = world.controls.filter((c) => c !== variable);
  const numeric = isNumericControl(variable);

  for (let i = 0; i < runs.length; i++) {
    for (let j = i + 1; j < runs.length; j++) {
      const a = runs[i]!;
      const b = runs[j]!;
      if (others.some((c) => controlDiffers(c, a.setup, b.setup))) continue;
      if (!controlDiffers(variable, a.setup, b.setup)) continue;
      const ya = primary(world, a);
      const yb = primary(world, b);
      if (ya === null || yb === null) continue;
      const rel = (yb - ya) / ya; // relative change from a to b
      const size = Math.abs(rel);

      let contradicted = false;
      if (parsed.relation === "positive" || parsed.relation === "negative") {
        if (!numeric) continue;
        const def = CONTROLS[variable as keyof typeof CONTROLS];
        if (def.kind !== "numeric") continue;
        const dx = (b.setup[variable] as number) - (a.setup[variable] as number);
        if (Math.abs(dx) < MIN_CLAIM_SPAN * (def.max - def.min)) continue;
        const expectedSign = (parsed.relation === "positive" ? 1 : -1) * Math.sign(dx);
        contradicted = size < 0.03 || (Math.sign(rel) === -expectedSign && size > 0.05);
      } else if (parsed.relation === "differs") {
        // With a named value ("red balls…"), only pairs that compare that value with another one count.
        if (parsed.value && !numeric && a.setup[variable] !== parsed.value && b.setup[variable] !== parsed.value) continue;
        contradicted = size < 0.03;
      } else if (parsed.relation === "none") {
        contradicted = size > 0.08;
      }
      if (contradicted) return { id: "CLAIM_CONTRADICTED", runs: [a.number, b.number], controls: [variable] };
    }
  }
  return null;
}

/** FEW_VALUES: the claimed variable has been tested at fewer than min(3, number of categories) values. */
export function detectFewValues({ world, runs, hypothesis }: DetectorContext): Detection | null {
  const variable = hypothesis?.parsed.variable;
  if (!variable || !world.controls.includes(variable)) return null;
  const def = CONTROLS[variable];
  const needed = def.kind === "categorical" ? Math.min(3, def.options.length) : 3;
  const count = distinctValues(world, runs, variable).length;
  if (count >= needed) return null;
  return { id: "FEW_VALUES", runs: [], controls: [variable], valueCount: count };
}

/** NO_REPEAT: 6 or more runs and no two runs share an identical setup. */
export function detectNoRepeat({ world, runs }: DetectorContext): Detection | null {
  if (runs.length < 6) return null;
  for (let i = 0; i < runs.length; i++) {
    for (let j = i + 1; j < runs.length; j++) {
      if (sameSetup(world, runs[i]!.setup, runs[j]!.setup)) return null;
    }
  }
  return { id: "NO_REPEAT", runs: [runs[runs.length - 1]!.number], controls: [] };
}

/** NARROW_RANGE: a numeric control tested at 3+ values covers less than 30% of its allowed range. */
export function detectNarrowRange({ world, runs }: DetectorContext): Detection | null {
  for (const id of world.controls) {
    if (!isNumericControl(id)) continue;
    const values = distinctValues(world, runs, id) as number[];
    if (values.length < 3) continue;
    const def = CONTROLS[id];
    const span = (Math.max(...values) - Math.min(...values)) / (def.max - def.min);
    if (span < 0.3) return { id: "NARROW_RANGE", runs: [], controls: [id] };
  }
  return null;
}

/** UNTESTED: 8 or more runs and a control has only ever had one value. */
export function detectUntested({ world, runs }: DetectorContext): Detection | null {
  if (runs.length < 8) return null;
  for (const id of world.controls) {
    if (distinctValues(world, runs, id).length === 1) return { id: "UNTESTED", runs: [], controls: [id] };
  }
  return null;
}

/** NO_CLAIM: 15 or more runs and no hypothesis. */
export function detectNoClaim({ runs, hypothesis }: DetectorContext): Detection | null {
  if (runs.length < 15 || hypothesis) return null;
  return { id: "NO_CLAIM", runs: [], controls: [] };
}

const DETECTORS: Record<DetectorId, (ctx: DetectorContext) => Detection | null> = {
  CLAIM_CONTRADICTED: detectClaimContradicted,
  MULTI_CHANGE: detectMultiChange,
  FEW_VALUES: detectFewValues,
  NO_REPEAT: detectNoRepeat,
  NARROW_RANGE: detectNarrowRange,
  UNTESTED: detectUntested,
  NO_CLAIM: detectNoClaim,
};

/** Every detector that fires, in selection order. */
export function runDetectors(ctx: DetectorContext): Detection[] {
  return DETECTOR_ORDER.map((id) => DETECTORS[id](ctx)).filter((d): d is Detection => d !== null);
}
