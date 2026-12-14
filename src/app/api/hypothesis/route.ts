/**
 * POST /api/hypothesis — reads the student's claim into a structured form.
 * Input: the claim text and the world's controls and outputs. It never receives the hidden law.
 * Without a key, or if the AI fails or returns something invalid, the rule-based parser answers.
 */
import { aiConfigured, generateJson } from "@/lib/ai/client";
import { HYPOTHESIS_JSON_SCHEMA, HYPOTHESIS_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { json, readInput } from "@/lib/api/guard";
import { HypothesisInputSchema, ParsedHypothesisSchema } from "@/lib/api/schemas";
import { fallbackParse } from "@/lib/coach/fallbackParser";
import { CONTROLS, OUTPUTS } from "@/lib/sim/controls";
import { getWorld } from "@/lib/sim/worlds";

export async function POST(request: Request) {
  const input = await readInput(request, "hypothesis", HypothesisInputSchema);
  if (!input.ok) return input.response;
  const { text, worldId, controls, outputs } = input.data;
  const world = getWorld(worldId);
  const rules = () => json({ source: "rules", parsed: fallbackParse(text, world) });
  if (!aiConfigured()) return rules();

  const prompt = [
    `Controls the student can change: ${controls.map((c) => `${c} (${CONTROLS[c].label})`).join(", ")}.`,
    `Measured outputs: ${outputs.map((o) => `${o} (${OUTPUTS[o].label})`).join(", ")}. Primary output: ${world.primaryOutput}.`,
    `Claim: "${text}"`,
  ].join("\n");

  try {
    const raw = await generateJson({ system: HYPOTHESIS_SYSTEM_PROMPT, prompt, schema: HYPOTHESIS_JSON_SCHEMA, temperature: 0 });
    const parsed = ParsedHypothesisSchema.safeParse(raw);
    if (!parsed.success) return rules();
    const p = parsed.data;
    // Keep the AI inside this world's controls and outputs.
    if (p.variable && !controls.includes(p.variable)) return rules();
    if (p.outcome && !outputs.includes(p.outcome)) return rules();
    return json({ source: "ai", parsed: p });
  } catch {
    return rules();
  }
}
