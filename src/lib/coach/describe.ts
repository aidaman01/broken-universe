import type { ParsedHypothesis } from "@/lib/session/types";
import { CONTROLS, OUTPUTS } from "@/lib/sim/controls";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Plain reading of a parsed claim: "as mass increases, fall time decreases". */
export function describeClaim(p: ParsedHypothesis): string {
  if (!p.variable && p.relation === "none") return "nothing here is different from normal physics";
  if (!p.variable || p.relation === "unclear") return "I couldn't tell which control you mean or what you expect to happen.";
  const variable = CONTROLS[p.variable].label.toLowerCase();
  const outcome = p.outcome ? OUTPUTS[p.outcome].label.toLowerCase() : "the result";
  switch (p.relation) {
    case "positive":
      return `as ${variable} increases, ${outcome} increases`;
    case "negative":
      return `as ${variable} increases, ${outcome} decreases`;
    case "none":
      return `${variable} makes no difference to ${outcome}`;
    case "differs":
      return p.value ? `${p.value} ones have a different ${outcome} from the others` : `changing the ${variable} changes the ${outcome}`;
  }
}

export function claimReading(p: ParsedHypothesis): string {
  const body = describeClaim(p);
  const readable = (p.variable && p.relation !== "unclear") || (!p.variable && p.relation === "none");
  return readable ? `You're saying: ${body}.` : cap(body);
}
