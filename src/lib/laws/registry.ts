/**
 * Hidden-law definitions. This module is the only place that knows how each law bends physics.
 * It is imported by the browser simulation and the final test, never by the coach or hypothesis API routes.
 */
import type { Rng } from "@/lib/rng";
import { COLOURS, DEG } from "@/lib/sim/controls";
import { G0, type ActiveLaw, type BrokenLaw, type Law, type LawId, type LawParams, type WorldId } from "@/lib/sim/types";

const num = (params: LawParams, key: string): number => {
  const value = params[key];
  if (typeof value !== "number") throw new Error(`Law parameter ${key} must be a number`);
  return value;
};

const str = (params: LawParams, key: string): string => {
  const value = params[key];
  if (typeof value !== "string") throw new Error(`Law parameter ${key} must be a string`);
  return value;
};

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = (n: number, decimals: number) => Number(n.toFixed(decimals)).toString();

export const D1: BrokenLaw = {
  id: "D1",
  worldId: "drop-tower",
  summary: "Gravity weakens with height: g(y) = g0 / (1 + y / L)",
  relevantControl: "height",
  decoys: ["mass", "colour", "size"],
  sampleParams: (rng: Rng) => ({ L: rng.uniform(10, 30) }),
  revealText: (p) => `Gravity gets weaker the higher you go: g = 9.8 / (1 + height / ${fmt(num(p, "L"), 1)} m).`,
  gravity: ({ x, params }) => G0 / (1 + Math.max(x, 0) / num(params, "L")),
};

export const D2: BrokenLaw = {
  id: "D2",
  worldId: "drop-tower",
  summary: "Heavier balls feel stronger gravity: g = g0 · m^p",
  relevantControl: "mass",
  decoys: ["colour", "size"],
  sampleParams: (rng: Rng) => ({ p: rng.uniform(0.4, 0.6) }),
  revealText: (p) => `Heavier balls feel stronger gravity: g = 9.8 × mass^${fmt(num(p, "p"), 2)}.`,
  gravity: ({ setup, params }) => G0 * Math.pow(setup.mass, num(params, "p")),
};

export const D3: BrokenLaw = {
  id: "D3",
  worldId: "drop-tower",
  summary: "One colour feels k times stronger gravity",
  relevantControl: "colour",
  decoys: ["mass", "size"],
  specialParam: "colour",
  sampleParams: (rng: Rng) => ({ colour: rng.pick(COLOURS), k: rng.uniform(1.8, 2.5) }),
  revealText: (p) => `${capitalise(str(p, "colour"))} balls feel ${fmt(num(p, "k"), 1)}× stronger gravity.`,
  gravity: ({ setup, params }) => (setup.colour === str(params, "colour") ? G0 * num(params, "k") : G0),
};

export const P1: BrokenLaw = {
  id: "P1",
  worldId: "pendulum",
  summary: "Heavier pendulums feel stronger gravity: g_eff = g0 · m^p",
  relevantControl: "mass",
  decoys: ["colour"],
  sampleParams: (rng: Rng) => ({ p: rng.uniform(0.4, 0.6) }),
  revealText: (p) => `Heavier pendulums swing faster: g = 9.8 × mass^${fmt(num(p, "p"), 2)}.`,
  gravity: ({ setup, params }) => G0 * Math.pow(setup.mass, num(params, "p")),
};

export const P2: BrokenLaw = {
  id: "P2",
  worldId: "pendulum",
  summary: "Period grows in proportion to length: g_eff = g0 · (1 m / L)",
  relevantControl: "length",
  decoys: ["mass", "colour"],
  sampleParams: () => ({}),
  revealText: () => "The period grows in proportion to length, not its square root.",
  gravity: ({ setup }) => G0 / setup.length,
};

export const P3: BrokenLaw = {
  id: "P3",
  worldId: "pendulum",
  summary: "Bigger swings are faster: g_eff = g0 · (1 + a · θ0)",
  relevantControl: "releaseAngle",
  decoys: ["mass", "colour"],
  sampleParams: (rng: Rng) => ({ a: rng.uniform(0.9, 1.5) }),
  revealText: (p) => `Bigger swings are faster: g = 9.8 × (1 + ${fmt(num(p, "a"), 2)} × release angle in radians).`,
  gravity: ({ setup, params }) => G0 * (1 + num(params, "a") * setup.releaseAngle * DEG),
};

export const R1: BrokenLaw = {
  id: "R1",
  worldId: "ramp",
  summary: "One colour has almost no friction: μ = 0.05 for it, 0.3 for the others",
  relevantControl: "colour",
  decoys: ["mass", "size"],
  specialParam: "colour",
  sampleParams: (rng: Rng) => ({ colour: rng.pick(COLOURS) }),
  revealText: (p) => `${capitalise(str(p, "colour"))} blocks have almost no friction.`,
  friction: ({ setup, params }) => (setup.colour === str(params, "colour") ? 0.05 : 0.3),
};

export const R2: BrokenLaw = {
  id: "R2",
  worldId: "ramp",
  summary: "Friction grows with speed: μ = 0.1 + k · v",
  relevantControl: "rampAngle",
  decoys: ["mass", "colour", "size"],
  sampleParams: (rng: Rng) => ({ k: rng.uniform(0.03, 0.08) }),
  revealText: (p) => `Friction grows with speed: μ = 0.1 + ${fmt(num(p, "k"), 2)} × speed.`,
  friction: ({ v, params }) => 0.1 + num(params, "k") * Math.max(v, 0),
};

export const R3: BrokenLaw = {
  id: "R3",
  worldId: "ramp",
  summary: "Heavier blocks have more friction: μ = 0.15 · √m",
  relevantControl: "mass",
  decoys: ["colour", "size"],
  sampleParams: () => ({}),
  revealText: () => "Heavier blocks have more friction: μ = 0.15 × √mass.",
  friction: ({ setup }) => 0.15 * Math.sqrt(setup.mass),
};

/**
 * C0, the control world ("Is anything broken?"): normal physics in any world. It has no gravity or
 * friction hook, so the worlds fall back to textbook physics. It tests over-claiming: the right
 * conclusion is that nothing changed, and normal-physics predictions pass its final test.
 */
export const C0: Law = {
  id: "C0",
  worldId: "any",
  summary: "Nothing is broken: normal physics",
  relevantControl: null,
  decoys: [],
  sampleParams: () => ({}),
  revealText: () => "Nothing was broken. This world follows normal physics.",
};

/** Chance that a fresh session is the control world instead of a broken law. */
export const CONTROL_CHANCE = 0.1;

/** The nine broken laws. C0 is kept apart because it belongs to every world. */
export const LAWS: readonly BrokenLaw[] = [D1, D2, D3, P1, P2, P3, R1, R2, R3];

export function getLaw(id: LawId): Law {
  const law = id === "C0" ? C0 : LAWS.find((l) => l.id === id);
  if (!law) throw new Error(`Unknown law: ${id}`);
  return law;
}

export function lawsForWorld(worldId: WorldId): readonly BrokenLaw[] {
  return LAWS.filter((l) => l.worldId === worldId);
}

/** Pick one broken law of the world at random and sample its constants. */
export function pickLaw(worldId: WorldId, rng: Rng): { lawId: LawId; params: LawParams } {
  const law = rng.pick(lawsForWorld(worldId));
  return { lawId: law.id, params: law.sampleParams(rng) };
}

/**
 * The law for a fresh session: usually a broken law, and with chance CONTROL_CHANCE the control world C0.
 * The C0 draw uses its own stream, so it never shifts which broken law a seed picks.
 */
export function pickSessionLaw(worldId: WorldId, lawRng: Rng, controlRng: Rng): { lawId: LawId; params: LawParams } {
  const broken = pickLaw(worldId, lawRng);
  return controlRng.next() < CONTROL_CHANCE ? { lawId: "C0", params: {} } : broken;
}

export function activeLaw(lawId: LawId, params: LawParams): ActiveLaw {
  return { law: getLaw(lawId), params };
}
