/**
 * POST /api/grade-statement — after the final test is scored, compare the student's description of
 * the law with the true law. This is the only AI route that knows the law, and it is called only
 * from the report, once the law has been revealed. With no key, it returns no grade.
 */
import { aiConfigured, describeAiError, generateJson } from "@/lib/ai/client";
import { GRADE_EFFECTS, GRADE_JSON_SCHEMA, GRADE_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { json, readInput } from "@/lib/api/guard";
import { GradeInputSchema, GradeOutputSchema } from "@/lib/api/schemas";
import { getLaw } from "@/lib/laws/registry";
import { CONTROLS } from "@/lib/sim/controls";

export async function POST(request: Request) {
  const input = await readInput(request, "grade-statement", GradeInputSchema);
  if (!input.ok) return input.response;
  const { lawId, statement } = input.data;
  const none = (reason: string) => json({ source: "none", reason });
  if (!aiConfigured()) return none("no-ai");

  const law = getLaw(lawId);
  const prompt = [
    `True law: ${law.summary}.`,
    `What that means: ${GRADE_EFFECTS[lawId]}`,
    law.relevantControl
      ? `The control that matters: ${CONTROLS[law.relevantControl].label}.`
      : "Nothing was changed. A statement that says the world follows normal physics, or that nothing is broken, matches.",
    law.decoys.length > 0 ? `Controls that do nothing: ${law.decoys.map((c) => CONTROLS[c].label).join(", ")}.` : "",
    `Student's statement: "${statement}"`,
  ]
    .filter(Boolean)
    .join("\n");

  // Grading runs once, on the report, so one retry is worth the wait.
  let reason = "error";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      // The report waits in the background, so each attempt gets longer than the in-lab calls.
      const raw = await generateJson({ system: GRADE_SYSTEM_PROMPT, prompt, schema: GRADE_JSON_SCHEMA, temperature: 0, timeoutMs: 9000 });
      const parsed = GradeOutputSchema.safeParse(raw);
      if (parsed.success) return json({ source: "ai", ...parsed.data });
      reason = "invalid";
    } catch (error) {
      console.warn("grade: AI call failed", describeAiError(error));
      reason = "error";
    }
  }
  return none(reason);
}
