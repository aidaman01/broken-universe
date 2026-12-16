/**
 * POST /api/coach — words one coaching question for a detected weakness.
 * Input: the detector id, the world's controls and outputs, up to 8 logged runs and the student's claim.
 * It never receives the hidden law. On any failure the client uses a template.
 */
import { aiConfigured, describeAiError, generateText } from "@/lib/ai/client";
import { COACH_SYSTEM_PROMPT, DETECTOR_DESCRIPTIONS } from "@/lib/ai/prompts";
import { json, readInput } from "@/lib/api/guard";
import { CoachInputSchema, type CoachInput } from "@/lib/api/schemas";
import { checkNudge } from "@/lib/coach/safety";
import { CONTROLS, OUTPUTS } from "@/lib/sim/controls";

const WORLD_NAMES = { "drop-tower": "Drop Tower", pendulum: "Pendulum", ramp: "Ramp" } as const;

function buildPrompt(input: CoachInput): string {
  const header = ["Run", ...input.controls.map((c) => CONTROLS[c].label), ...input.outputs.map((o) => `${OUTPUTS[o].label} (${OUTPUTS[o].unit})`)];
  const rows = input.rows.map((r) => [
    `#${r.number}`,
    ...input.controls.map((c) => String(r.setup[c] ?? "")),
    ...input.outputs.map((o) => (r.outputs[o] !== undefined ? r.outputs[o]!.toFixed(2) : "none")),
  ]);
  return [
    `World: ${WORLD_NAMES[input.worldId]}`,
    `Weakness in the student's method (${input.detectorId}): ${DETECTOR_DESCRIPTIONS[input.detectorId]}`,
    input.hypothesisText ? `The student's current claim: "${input.hypothesisText}"` : "The student has not written a claim yet.",
    ...(rows.length > 0
      ? ["Relevant logged runs:", [header, ...rows].map((r) => r.join(" | ")).join("\n"), "Write the one question now. Only cite run numbers from the table."]
      : ["The student has not logged any runs yet.", "Write the one question now. Do not mention any run numbers or other numbers."]),
  ].join("\n\n");
}

export async function POST(request: Request) {
  const input = await readInput(request, "coach", CoachInputSchema);
  if (!input.ok) return input.response;
  if (!aiConfigured()) return json({ source: "fallback", reason: "no-ai" });
  try {
    const text = await generateText({ system: COACH_SYSTEM_PROMPT, prompt: buildPrompt(input.data) });
    const safe = checkNudge(text, new Set(input.data.rows.map((r) => r.number)));
    if (!safe.ok) {
      // The filter's rule name only (for example "too long" or "number not a run: 4"), never the text.
      console.warn("coach: AI text rejected,", safe.reason);
      return json({ source: "fallback", reason: "unsafe" });
    }
    return json({ source: "ai", text: safe.text });
  } catch (error) {
    console.warn("coach: AI call failed", describeAiError(error));
    return json({ source: "fallback", reason: "ai-error" });
  }
}
