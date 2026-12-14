/**
 * Inquiry skill scores for the report, computed by code from the run log and the claims.
 * Example runs (judge mode) are not the student's own, so they are left out except as a
 * reference for repeats.
 */
import { changedControls, sameSetup } from "@/lib/coach/detectors";
import type { Session } from "@/lib/session/types";
import { CONTROLS, isNumericControl } from "@/lib/sim/controls";
import { getWorld } from "@/lib/sim/worlds";

export type SkillId = "controlled" | "repeated" | "range" | "evidence";

export type SkillScore = {
  id: SkillId;
  label: string;
  /** 0–1, or null when there is not enough data to score it. */
  score: number | null;
  sentence: string;
};

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function scoreControlledVariables(session: Session): SkillScore {
  const world = getWorld(session.worldId);
  const runs = session.runs.filter((r) => !r.example);
  let pairs = 0;
  let single = 0;
  for (let i = 1; i < runs.length; i++) {
    const changes = changedControls(world, runs[i - 1]!.setup, runs[i]!.setup).length;
    if (changes === 0) continue; // repeats are excluded
    pairs++;
    if (changes === 1) single++;
  }
  const label = "Controlled variables";
  if (pairs === 0) return { id: "controlled", label, score: null, sentence: "You need at least two different runs to show this skill." };
  return {
    id: "controlled",
    label,
    score: single / pairs,
    sentence: `In ${single} of your ${pairs} ${pairs === 1 ? "step" : "steps"} from one run to the next you changed exactly one control${single === pairs ? ", so every comparison was fair." : "."}`,
  };
}

export function scoreRepeatedTrials(session: Session): SkillScore {
  const world = getWorld(session.worldId);
  let repeats = 0;
  session.runs.forEach((run, i) => {
    if (run.example) return;
    if (session.runs.slice(0, i).some((earlier) => sameSetup(world, earlier.setup, run.setup))) repeats++;
  });
  const score = repeats === 0 ? 0 : repeats === 1 ? 0.5 : 1;
  const sentence =
    repeats === 0
      ? "You never repeated a run, so you couldn't tell real differences from measurement noise."
      : repeats === 1
        ? "You repeated one run. Another repeat would show how much results wobble on their own."
        : `You repeated runs ${repeats} times, so you could tell real effects from noise.`;
  return { id: "repeated", label: "Repeated trials", score, sentence };
}

export function scoreRangeCovered(session: Session): SkillScore {
  const world = getWorld(session.worldId);
  const runs = session.runs.filter((r) => !r.example);
  const shares: number[] = [];
  for (const id of world.controls) {
    if (!isNumericControl(id)) continue;
    const values = runs.map((r) => r.setup[id]);
    if (values.length === 0) continue;
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (max - min < 1e-9) continue; // not varied
    const def = CONTROLS[id];
    shares.push((max - min) / (def.max - def.min));
  }
  const label = "Range covered";
  if (shares.length === 0) return { id: "range", label, score: 0, sentence: "You never varied a numeric control, so you saw only one slice of each range." };
  const score = shares.reduce((a, b) => a + b, 0) / shares.length;
  return {
    id: "range",
    label,
    score,
    sentence: `On average you tested ${pct(score)} of the range of each control you varied${score >= 0.7 ? ", wide enough to see the whole pattern." : "."}`,
  };
}

/** Did the student change their claim within 5 runs of the coach pointing out contradicting evidence? */
export function scoreUsedEvidence(session: Session): SkillScore | null {
  const contradictions = session.nudges.filter((n) => n.id === "CLAIM_CONTRADICTED");
  if (contradictions.length === 0) return null;
  let revised = 0;
  for (const nudge of contradictions) {
    const contradicted = [...session.hypotheses].reverse().find((h) => h.seq < nudge.seq);
    const changed = session.hypotheses.some(
      (h) => h.seq > nudge.seq && h.submittedAtRun <= nudge.atRun + 5 && h.text.trim().toLowerCase() !== contradicted?.text.trim().toLowerCase(),
    );
    if (changed) revised++;
  }
  const score = revised / contradictions.length;
  return {
    id: "evidence",
    label: "Used evidence",
    score,
    sentence:
      score === 1
        ? "When your own runs disagreed with your claim, you revised it within 5 runs."
        : score === 0
          ? "When your own runs disagreed with your claim, you kept it. Revising a claim is what scientists do."
          : "Sometimes you revised your claim when the evidence disagreed, and sometimes you kept it.",
  };
}

export function computeSkills(session: Session): SkillScore[] {
  const skills: (SkillScore | null)[] = [
    scoreControlledVariables(session),
    scoreRepeatedTrials(session),
    scoreRangeCovered(session),
    scoreUsedEvidence(session),
  ];
  return skills.filter((s): s is SkillScore => s !== null);
}
