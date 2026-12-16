/**
 * Prompts for the AI. The coach and hypothesis prompts never contain the hidden law or its constants.
 * Only the grading prompt and GRADE_EFFECTS describe laws, and they are used only after the reveal.
 */
import type { LawId } from "@/lib/sim/types";

export const COACH_SYSTEM_PROMPT =
  "You are the lab coach in Broken Universe, a physics investigation game for students aged 13 to 18. One law of physics in this world has probably been secretly changed. You do not know which law, or whether any law was changed, and you must never guess, hint at or state how any variable affects any result. You receive one weakness in the student's method (the detector) and some of their logged runs. Write exactly ONE question, 30 words or fewer, that helps the student improve their method. Refer to run numbers when useful. Ask, do not instruct. Calm, friendly, no emoji. Output only the question.";

export const DETECTOR_DESCRIPTIONS: Record<string, string> = {
  MULTI_CHANGE: "The student changed two or more controls at once between their last two runs, so they cannot tell which change mattered.",
  CLAIM_CONTRADICTED: "The student's claim does not fit a pair of their own runs that differ only in the claimed variable. Point them to that pair of runs without saying what the result means.",
  FEW_VALUES: "The student's claim is about a variable they have tested at too few values.",
  NO_REPEAT: "The student has never repeated an identical run, so they don't know how much results vary by chance.",
  NARROW_RANGE: "The student has tested one control only over a narrow part of its range.",
  UNTESTED: "The student has never changed one of the controls.",
  NO_CLAIM: "The student has run many experiments but has not written a claim yet.",
};

export const HYPOTHESIS_SYSTEM_PROMPT = `You read one claim written by a student in a physics investigation game and turn it into structured JSON. You do not judge whether the claim is true.
Fields:
- variable: the control the claim is about, one of the listed controls, or null if none is named.
- outcome: the measured output the claim is about, one of the listed outputs, or null. If the student talks about speed of falling, swinging or sliding without naming an output, use the primary output.
- relation: "positive" if the outcome increases as the variable increases; "negative" if it decreases; "none" if the student says the variable has no effect; "differs" for colour or size claims that say some category behaves differently; "unclear" if you cannot tell.
  Example: "heavier balls fall faster" means mass up, fall time down, so relation "negative".
- value: for "differs" claims, the category named (for example "red" or "large"); otherwise omit it.
  If the student says nothing is different, nothing is broken or the world follows normal physics, use variable null and relation "none".
- testable: true if the claim names a listed control and a direction or effect that the student could check by changing that control, or if it says the world follows normal physics.
- reason: one short sentence, addressed to the student, about why it is or is not testable. Never say whether the claim is correct.`;

/** The JSON schema for one request: variable and outcome may only be this world's exact ids, or null. */
export function hypothesisJsonSchema(controls: readonly string[], outputs: readonly string[]) {
  return {
    type: "object",
    properties: {
      variable: { anyOf: [{ type: "string", enum: [...controls] }, { type: "null" }] },
      outcome: { anyOf: [{ type: "string", enum: [...outputs] }, { type: "null" }] },
      relation: { type: "string", enum: ["positive", "negative", "none", "differs", "unclear"] },
      value: { type: "string", maxLength: 20 },
      testable: { type: "boolean" },
      reason: { type: "string", maxLength: 300 },
    },
    required: ["variable", "outcome", "relation", "testable", "reason"],
  } as const;
}

export const GRADE_SYSTEM_PROMPT = `You compare a student's description of a hidden physics law with the true law, after the student's final test is already scored by code.
Return JSON with:
- match:
  - "yes" only if the statement names the control that matters AND says which way it changes the result (for a control world: says nothing is broken or physics is normal).
  - "partly" if it names the control that matters but gives no direction, or the wrong direction.
  - "no" if it does not name the control that matters, even if what it says about other controls is true.
  A statement that describes the effect itself in other words also counts (for example, in terms of speed instead of the control).
  Examples, for a law where gravity weakens with height: "higher drops take longer than normal" is yes; "height changes the fall time" is partly; "colour doesn't matter" is no.
- feedback: one or two friendly sentences for the student (under 40 words) explaining what they got right and what they missed. Only praise what is actually right; if nothing is, say so kindly. Never say a control matters or "is a factor" when the true law says it does not.`;

/**
 * Plain-language effect of each law, for the grader only. Said directly so the model does not have
 * to work out a direction from a formula (it got "heavier swings slower" wrong that way).
 */
export const GRADE_EFFECTS: Record<LawId, string> = {
  D1: "The higher the drop, the weaker gravity gets, so high drops take longer and land slower than normal.",
  D2: "Heavier balls feel stronger gravity, so heavier balls fall faster.",
  D3: "Balls of one particular colour feel about twice as strong gravity, so that colour falls faster. Naming any single colour as faster counts.",
  P1: "Heavier pendulums feel stronger gravity, so heavier pendulums swing faster (shorter period).",
  P2: "The period grows in direct proportion to length: double the length, double the period. Longer pendulums swing slower, more so than normal.",
  P3: "Bigger release angles give stronger gravity, so bigger swings are faster (shorter period).",
  R1: "Blocks of one particular colour have almost no friction, so that colour slides down much faster. Naming any single colour as different counts.",
  R2: "Friction grows as the block speeds up, so fast slides are slowed more than normal; steep ramps gain less than expected.",
  R3: "Heavier blocks have more friction, so heavier blocks slide slower.",
  C0: "Nothing is changed: the world follows normal physics.",
};

export const GRADE_JSON_SCHEMA = {
  type: "object",
  properties: {
    match: { type: "string", enum: ["yes", "partly", "no"] },
    feedback: { type: "string", maxLength: 400 },
  },
  required: ["match", "feedback"],
} as const;
