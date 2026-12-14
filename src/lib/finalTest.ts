/**
 * The final test: three setups the student has never run, chosen so that predicting with normal physics
 * fails. Code generates and scores it; the AI plays no part.
 */
import { sameSetup } from "@/lib/coach/detectors";
import { roundToStep } from "@/lib/format";
import { deriveRng, type Rng } from "@/lib/rng";
import { CONTROLS, DEFAULT_SETUP } from "@/lib/sim/controls";
import { primaryValue } from "@/lib/sim/evaluate";
import type { ActiveLaw, Setup, World } from "@/lib/sim/types";

/** A prediction within 15% of the noiseless hidden-law value is correct. */
export const TOLERANCE = 0.15;
/** At least 2 setups must separate normal physics from the hidden law by this much. */
export const MIN_SEPARATION = 0.25;
export const PASS_MARK = 2;
const CANDIDATES_PER_ROUND = 300;
const MAX_ROUNDS = 4;

type Candidate = { setup: Setup; hidden: number; normal: number; separation: number };

function randomSetup(world: World, active: NonNullable<ActiveLaw>, rng: Rng): Setup {
  const setup: Setup = { ...DEFAULT_SETUP };
  const relevant = active.law.relevantControl;
  const special = active.law.specialParam ? active.params[active.law.specialParam] : undefined;
  for (const id of world.controls) {
    const def = CONTROLS[id];
    if (def.kind === "numeric") {
      const range = def.max - def.min;
      let value: number;
      if (id === relevant && rng.next() < 0.7) {
        // Bias towards the ends of the relevant control's range, where the hidden law shows most.
        value = rng.next() < 0.5 ? def.min + rng.next() * 0.15 * range : def.max - rng.next() * 0.15 * range;
      } else {
        value = rng.uniform(def.min, def.max);
      }
      Object.assign(setup, { [id]: roundToStep(value, def.step, def.min, def.max) });
    } else {
      const value = id === relevant && special !== undefined && rng.next() < 0.5 ? special : rng.pick(def.options);
      Object.assign(setup, { [id]: value });
    }
  }
  return setup;
}

/** How different two setups are: normalised differences summed over the world's controls, relevant control counted twice. */
function setupDistance(world: World, active: NonNullable<ActiveLaw>, a: Setup, b: Setup): number {
  let d = 0;
  for (const id of world.controls) {
    const def = CONTROLS[id];
    const diff = def.kind === "categorical" ? (a[id] === b[id] ? 0 : 1) : Math.abs((a[id] as number) - (b[id] as number)) / (def.max - def.min);
    d += id === active.law.relevantControl ? 2 * diff : diff;
  }
  return d;
}

/**
 * Generate 3 setups: at least 2 separated by 25% or more, none identical to a logged run, all valid.
 * For categorical laws, at least one uses the special category and one uses another.
 * For the control world C0 nothing can separate from normal physics, so the 3 setups are simply
 * valid, unseen and as different from each other as possible; normal-physics predictions pass.
 */
export function generateFinalTest(world: World, active: ActiveLaw, seed: number, logged: Setup[]): Setup[] {
  if (!active) throw new Error("The final test needs a hidden law");
  const rng = deriveRng(seed, "final-test");
  const law = active.law;
  const specialKey = law.specialParam;
  const special = specialKey ? active.params[specialKey] : undefined;
  const control = law.relevantControl === null;
  const isSpecial = (s: Setup) => special !== undefined && law.relevantControl !== null && s[law.relevantControl] === special;

  const pool: Candidate[] = [];
  for (let round = 0; round < MAX_ROUNDS; round++) {
    for (let i = 0; i < CANDIDATES_PER_ROUND; i++) {
      const setup = randomSetup(world, active, rng);
      if (logged.some((l) => sameSetup(world, l, setup))) continue;
      if (pool.some((c) => sameSetup(world, c.setup, setup))) continue;
      const hidden = primaryValue(world, setup, active);
      const normal = primaryValue(world, setup, null);
      if (hidden === null || normal === null || hidden <= 0) continue;
      pool.push({ setup, hidden, normal, separation: Math.abs(normal - hidden) / hidden });
    }
    if (control && pool.length >= 3) break;
    const separated = pool.filter((c) => c.separation >= MIN_SEPARATION);
    const enough = separated.length >= 2 && (special === undefined || (separated.some(isSpecialC) && pool.some((c) => !isSpecialC(c))));
    if (enough) break;
  }
  function isSpecialC(c: Candidate) {
    return isSpecial(c.setup);
  }

  const dist = (a: Candidate, b: Candidate) => setupDistance(world, active, a.setup, b.setup);
  const furthestFrom = (options: Candidate[], chosen: Candidate[]) =>
    options.reduce<Candidate | undefined>((best, c) => {
      const score = Math.min(...chosen.map((x) => dist(c, x)));
      return !best || score > Math.min(...chosen.map((x) => dist(best, x))) ? c : best;
    }, undefined);

  const chosen: Candidate[] = [];
  if (control) {
    // C0: the first candidate, then the most different setup from it.
    if (pool.length < 3) throw new Error("Not enough candidate setups");
    chosen.push(pool[0]!);
    chosen.push(furthestFrom(pool.slice(1), chosen)!);
  } else {
    const separated = pool.filter((c) => c.separation >= MIN_SEPARATION).sort((a, b) => b.separation - a.separation);
    if (separated.length < 2) throw new Error(`Could not find separated setups for ${law.id}`);
    // 1st: the most separated setup (the special category first, for categorical laws).
    chosen.push(special !== undefined ? (separated.find(isSpecialC) ?? separated[0]!) : separated[0]!);
    // 2nd: a separated setup as different as possible from the 1st, so the test is not two near-copies.
    chosen.push(furthestFrom(separated.filter((c) => c !== chosen[0]), chosen)!);
  }
  // 3rd: for categorical laws a non-special category must appear; otherwise anything. Most different again.
  const rest = pool.filter((c) => !chosen.includes(c));
  const needsOther = special !== undefined && chosen.every(isSpecialC);
  const third = furthestFrom(needsOther ? rest.filter((c) => !isSpecialC(c)) : rest, chosen);
  if (!third) throw new Error("Not enough candidate setups");
  chosen.push(third);

  // Shuffle so the order gives nothing away.
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [chosen[i], chosen[j]] = [chosen[j]!, chosen[i]!];
  }
  return chosen.map((c) => c.setup);
}

export type ScoredItem = { setup: Setup; prediction: number | null; truth: number; correct: boolean };

export function isCorrect(prediction: number | null, truth: number): boolean {
  return prediction !== null && Number.isFinite(prediction) && Math.abs(prediction - truth) / truth <= TOLERANCE + 1e-9;
}

/** Score predictions against the noiseless hidden-law values. Pass with 2 or more correct. */
export function scoreFinalTest(world: World, active: ActiveLaw, setups: Setup[], predictions: (number | null)[]) {
  const items: ScoredItem[] = setups.map((setup, i) => {
    const truth = primaryValue(world, setup, active);
    if (truth === null) throw new Error("Final-test setup has no valid result");
    const prediction = predictions[i] ?? null;
    return { setup, prediction, truth, correct: isCorrect(prediction, truth) };
  });
  const correct = items.filter((i) => i.correct).length;
  return { items, correct, passed: correct >= PASS_MARK };
}
