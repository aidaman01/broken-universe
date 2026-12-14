/**
 * Fallback wording for every detector: 2–3 questions each, with run numbers and control names filled in.
 * Templates never mention a value, unit or direction, only run numbers and control names,
 * so they always pass the safety filter.
 */
import type { Detection, DetectorId } from "@/lib/session/types";
import { CONTROLS } from "@/lib/sim/controls";
import type { ControlId, OutputId, World } from "@/lib/sim/types";
import { OUTPUTS } from "@/lib/sim/controls";

type Fill = { a: string; b: string; runA: string; runB: string; run: string; result: string; count: string };
type Template = (f: Fill) => string;

const lower = (id: ControlId) => CONTROLS[id].label.toLowerCase();
const outputName = (id: OutputId) => OUTPUTS[id].label.toLowerCase();

const COUNT_WORDS = ["no", "one", "two", "three"];

export const TEMPLATES: Record<DetectorId, Template[]> = {
  MULTI_CHANGE: [
    (f) => `Between runs ${f.runA} and ${f.runB} you changed both ${f.a} and ${f.b}. If the ${f.result} changed, which one caused it?`,
    (f) => `Runs ${f.runA} and ${f.runB} differ in ${f.a} and ${f.b}. How could you tell which change made the difference?`,
    (f) => `${cap(f.a)} and ${f.b} both changed in run ${f.runB}. What would you need to keep the same to know which one mattered?`,
  ],
  CLAIM_CONTRADICTED: [
    (f) => `Runs ${f.runA} and ${f.runB} differ only in ${f.a}. Does what you saw there fit your claim?`,
    (f) => `Compare runs ${f.runA} and ${f.runB}, where only ${f.a} changed. Is that what your claim predicts?`,
    (f) => `Look again at runs ${f.runA} and ${f.runB}. Only the ${f.a} was different. How does your claim explain that result?`,
  ],
  FEW_VALUES: [
    (f) => `You have tried ${f.count} ${f.count === "one" ? "value" : "values"} of ${f.a} so far. Would another value strengthen your claim or change your mind?`,
    (f) => `Your claim is about ${f.a}. How confident can you be after testing ${f.count} ${f.count === "one" ? "value" : "values"}?`,
  ],
  NO_REPEAT: [
    () => "If you ran exactly the same setup twice, would you get exactly the same result?",
    () => "How much do your results wobble on their own? What could you run to find out?",
    () => "Have you repeated any run yet? How would you know if a difference is real or just noise?",
  ],
  NARROW_RANGE: [
    (f) => `All your ${f.a} values sit close together. What might happen far outside that band?`,
    (f) => `You have tested only a narrow slice of ${f.a}. Would the pattern hold across the whole range?`,
  ],
  UNTESTED: [
    (f) => `You haven't changed the ${f.a} yet. Could it matter here?`,
    (f) => `Every run so far used the same ${f.a}. How would you know whether it matters?`,
  ],
  NO_CLAIM: [
    () => "What pattern do you think you're seeing so far?",
    () => "You have plenty of data now. Can you put your best guess about the pattern into one sentence?",
  ],
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Deterministic template pick: varies with the run count so repeats don't always read the same. */
export function templateNudge(detection: Detection, world: World, runCount: number): string {
  const list = TEMPLATES[detection.id];
  const template = list[runCount % list.length]!;
  const [a, b] = detection.controls;
  const [runA, runB] = detection.runs;
  return template({
    a: a ? lower(a) : "",
    b: b ? lower(b) : "",
    runA: runA !== undefined ? String(runA) : "",
    runB: runB !== undefined ? String(runB) : "",
    run: runA !== undefined ? String(runA) : "",
    result: outputName(world.primaryOutput),
    count: COUNT_WORDS[detection.valueCount ?? 0] ?? String(detection.valueCount),
  });
}
