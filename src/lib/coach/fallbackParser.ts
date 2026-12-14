/**
 * Rule-based reading of a student's claim. Used when the AI is unavailable and always in judge mode.
 * It looks for a control (by name or synonym) and direction words, and maps them to a relation
 * against the world's primary output. When unsure it says "unclear".
 */
import type { ParsedHypothesis, Relation } from "@/lib/session/types";
import { COLOURS, CONTROLS } from "@/lib/sim/controls";
import type { ControlId, OutputId, World } from "@/lib/sim/types";

type VariableMatch = { id: ControlId; start: number; end: number; sign?: 1 | -1; value?: string };

/** Phrases that name a control. Sign: +1 means "more of the control", −1 "less". Longest phrases first. */
const SYNONYMS: { id: ControlId; phrase: string; sign?: 1 | -1; value?: string }[] = [
  { id: "releaseAngle", phrase: "release angle" },
  { id: "releaseAngle", phrase: "bigger swing", sign: 1 },
  { id: "releaseAngle", phrase: "bigger swings", sign: 1 },
  { id: "releaseAngle", phrase: "larger swing", sign: 1 },
  { id: "releaseAngle", phrase: "larger swings", sign: 1 },
  { id: "releaseAngle", phrase: "wider swing", sign: 1 },
  { id: "releaseAngle", phrase: "wider swings", sign: 1 },
  { id: "releaseAngle", phrase: "smaller swing", sign: -1 },
  { id: "releaseAngle", phrase: "smaller swings", sign: -1 },
  { id: "releaseAngle", phrase: "amplitude" },
  { id: "rampAngle", phrase: "ramp angle" },
  { id: "rampAngle", phrase: "steeper", sign: 1 },
  { id: "rampAngle", phrase: "steep", sign: 1 },
  { id: "rampAngle", phrase: "slope" },
  { id: "rampAngle", phrase: "incline" },
  { id: "height", phrase: "drop height" },
  { id: "height", phrase: "height" },
  { id: "height", phrase: "higher", sign: 1 },
  { id: "height", phrase: "taller", sign: 1 },
  { id: "height", phrase: "lower", sign: -1 },
  { id: "mass", phrase: "mass" },
  { id: "mass", phrase: "weight" },
  { id: "mass", phrase: "heavier", sign: 1 },
  { id: "mass", phrase: "heavy", sign: 1 },
  { id: "mass", phrase: "lighter", sign: -1 },
  { id: "mass", phrase: "light", sign: -1 },
  { id: "length", phrase: "length" },
  { id: "length", phrase: "longer", sign: 1 },
  { id: "length", phrase: "shorter", sign: -1 },
  { id: "colour", phrase: "colour" },
  { id: "colour", phrase: "color" },
  ...COLOURS.map((c) => ({ id: "colour" as ControlId, phrase: c, value: c })),
  { id: "size", phrase: "size" },
  { id: "size", phrase: "bigger", sign: 1, value: "large" },
  { id: "size", phrase: "larger", sign: 1, value: "large" },
  { id: "size", phrase: "large", value: "large" },
  { id: "size", phrase: "big", value: "large" },
  { id: "size", phrase: "smaller", sign: -1, value: "small" },
  { id: "size", phrase: "small", value: "small" },
  { id: "releaseAngle", phrase: "angle" },
  { id: "rampAngle", phrase: "angle" },
];

const NONE_PATTERNS = [
  /does ?n[o']?t matter/,
  /doesn't matter/,
  /do ?n[o']?t matter/,
  /don't matter/,
  /no effect/,
  /no difference/,
  /makes? no difference/,
  /does ?n[o']?t (?:affect|change|make)/,
  /doesn't (?:affect|change|make)/,
  /has nothing to do/,
  /\bnot affect/,
  /\bdoes nothing\b/,
  /\birrelevant\b/,
  /\bsame (?:time|period|speed)\b/,
];

/** Claims that nothing is broken: the control-world conclusion. Checked only when no control is named. */
const NORMAL_PATTERNS = [
  /\bnothing(?: is| was|'s)? (?:broken|different|changed|wrong|unusual|weird)\b/,
  /\bnothing (?:has )?changed\b/,
  /\bnormal physics\b/,
  /\b(?:physics|everything|it) (?:is|works|behaves|seems|looks) (?:normal|normally|the same as on earth|like on earth)\b/,
  /\bsame as (?:on )?earth\b/,
  /\bno (?:law|laws) (?:is|are|was|were) (?:broken|changed)\b/,
];

// Direction words for the outcome. For time outputs "faster" means a smaller value.
const FASTER = /\b(faster|quicker|quickly|sooner|speeds? up|less time|shorter time)\b/;
const SLOWER = /\b(slower|slowly|later|takes? longer|longer time|more time|slows? down)\b/;
const INCREASE = /\b(increases?|increasing|increased|more|higher|greater|bigger|larger|longer|grows?|rises?|goes up)\b/;
const DECREASE = /\b(decreases?|decreasing|decreased|less|lower|smaller|shorter|fewer|goes down)\b/;

const TIME_OUTPUTS: OutputId[] = ["fallTime", "period", "slideTime"];

function findVariable(text: string, world: World): VariableMatch | null {
  let best: VariableMatch | null = null;
  for (const syn of SYNONYMS) {
    if (!world.controls.includes(syn.id)) continue;
    const re = new RegExp(`\\b${syn.phrase.replace(/ /g, "\\s+")}\\b`);
    const m = re.exec(text);
    if (!m) continue;
    // Earliest mention wins; for ties, the longer phrase.
    if (!best || m.index < best.start || (m.index === best.start && m[0].length > best.end - best.start)) {
      best = { id: syn.id, start: m.index, end: m.index + m[0].length, sign: syn.sign, value: syn.value };
    }
  }
  return best;
}

/** Sign of a direction word in `segment`, as +1/−1 on the outcome value, or 0 if none. */
function outcomeSign(segment: string, outcome: OutputId): number {
  const isTime = TIME_OUTPUTS.includes(outcome);
  const faster = FASTER.exec(segment);
  const slower = SLOWER.exec(segment);
  const inc = INCREASE.exec(segment);
  const dec = DECREASE.exec(segment);
  // Pick the earliest direction word in the segment.
  const candidates: [RegExpExecArray | null, number][] = [
    [faster, isTime ? -1 : 1],
    [slower, isTime ? 1 : -1],
    [inc, 1],
    [dec, -1],
  ];
  let best: [number, number] | null = null;
  for (const [m, sign] of candidates) {
    if (m && (!best || m.index < best[0])) best = [m.index, sign];
  }
  return best ? best[1] : 0;
}

function variableSignNear(text: string, v: VariableMatch): { sign: 1 | -1; end: number } {
  if (v.sign) return { sign: v.sign, end: v.end };
  // "more mass", "as mass increases", "increasing the length", "the bigger the angle"
  const before = text.slice(Math.max(0, v.start - 24), v.start);
  const after = text.slice(v.end, v.end + 24);
  const afterInc = /^\s*(?:is\s+|gets\s+|goes\s+)?(increases?|increased|increasing|goes up|gets bigger|is bigger|is higher|rises?)/.exec(after);
  const afterDec = /^\s*(?:is\s+|gets\s+|goes\s+)?(decreases?|decreased|decreasing|goes down|gets smaller|is smaller|is lower)/.exec(after);
  if (afterInc) return { sign: 1, end: v.end + afterInc[0].length };
  if (afterDec) return { sign: -1, end: v.end + afterDec[0].length };
  if (/(more|greater|bigger|larger|higher|increas\w*|longer)\s+(?:the\s+)?$/.test(before)) return { sign: 1, end: v.end };
  if (/(less|smaller|lower|decreas\w*|shorter)\s+(?:the\s+)?$/.test(before)) return { sign: -1, end: v.end };
  return { sign: 1, end: v.end };
}

function pickOutcome(text: string, world: World): OutputId {
  if (world.outputs.includes("impactSpeed") && /\bimpact|hits? (?:the ground )?harder|landing speed\b/.test(text)) return "impactSpeed";
  return world.primaryOutput;
}

export function fallbackParse(rawText: string, world: World): ParsedHypothesis {
  const text = rawText.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
  const variable = findVariable(text, world);
  const outcome = pickOutcome(text, world);

  if (!variable && NORMAL_PATTERNS.some((p) => p.test(text))) {
    return {
      variable: null,
      outcome: world.primaryOutput,
      relation: "none",
      testable: true,
      reason: "It says this world follows normal physics, which you can test by checking whether any control changes the result in a surprising way.",
    };
  }

  if (!variable) {
    return {
      variable: null,
      outcome: null,
      relation: "unclear",
      testable: false,
      reason: `It doesn't name a control you can change here (${world.controls.map((c) => CONTROLS[c].label.toLowerCase()).join(", ")}).`,
    };
  }

  const categorical = CONTROLS[variable.id].kind === "categorical";
  const label = CONTROLS[variable.id].label.toLowerCase();

  if (NONE_PATTERNS.some((p) => p.test(text))) {
    return { variable: variable.id, outcome, relation: "none", testable: true, reason: `It says ${label} makes no difference, which you can test by changing only ${label}.` };
  }

  const { sign: vSign, end } = variableSignNear(text, variable);
  let oSign = outcomeSign(text.slice(end), outcome);
  if (oSign === 0) oSign = outcomeSign(text.slice(0, variable.start), outcome);

  if (oSign === 0) {
    return {
      variable: variable.id,
      outcome: null,
      relation: "unclear",
      testable: false,
      reason: `It names ${label} but doesn't say what happens to the result.`,
    };
  }

  if (categorical) {
    return {
      variable: variable.id,
      outcome,
      relation: "differs",
      ...(variable.value ? { value: variable.value } : {}),
      testable: true,
      reason: `It says ${variable.value ? `${variable.value} ones behave differently` : `${label} changes the result`}, which you can test by changing only ${label}.`,
    };
  }

  const relation: Relation = vSign * oSign > 0 ? "positive" : "negative";
  return { variable: variable.id, outcome, relation, testable: true, reason: `It links ${label} to the result in one direction, which you can test by changing only ${label}.` };
}
