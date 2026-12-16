/**
 * POST /api/hypothesis — reads the student's claim into a structured form.
 * Input: the claim text and the world's controls and outputs. It never receives the hidden law.
 * Without a key, or if the AI fails or returns something invalid, the rule-based parser answers.
 */
import { aiConfigured, generateJson } from "@/lib/ai/client";
import { hypothesisJsonSchema, HYPOTHESIS_SYSTEM_PROMPT } from "@/lib/ai/prompts";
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
  const rules = (reason: string) => json({ source: "rules", reason, parsed: fallbackParse(text, world) });
  if (!aiConfigured()) return rules("no-ai");

  const prompt = [
    `Controls the student can change: ${controls.map((c) => `${c} (${CONTROLS[c].label})`).join(", ")}.`,
    `Measured outputs: ${outputs.map((o) => `${o} (${OUTPUTS[o].label})`).join(", ")}. Primary output: ${world.primaryOutput}.`,
    `Claim: "${text}"`,
  ].join("\n");

  try {
    const raw = await generateJson({
      system: HYPOTHESIS_SYSTEM_PROMPT,
      prompt,
      schema: hypothesisJsonSchema(controls, outputs),
      temperature: 0,
    });
    const parsed = ParsedHypothesisSchema.safeParse(raw);
    if (!parsed.success) {
      // Field paths and codes only, never the student's words.
      console.warn("hypothesis: invalid AI output", parsed.error.issues.map((i) => `${i.path.join(".")}:${i.code}`).join(" "));
      return rules("invalid");
    }
    const p = parsed.data;
    // Keep the AI inside this world's controls and outputs.
    if ((p.variable && !controls.includes(p.variable)) || (p.outcome && !outputs.includes(p.outcome))) {
      console.warn("hypothesis: AI named a control or output outside this world");
      return rules("off-world");
    }
    return json({ source: "ai", parsed: p });
  } catch (error) {
    console.warn("hypothesis: AI call failed", error instanceof Error ? error.name : "unknown");
    return rules("ai-error");
  }
}
