import type { SkillId } from "@/lib/scoring";

export type StudentRow = {
  id: string;
  label: string;
  controlled: number;
  repeated: number;
  range: number;
  /** null when the coach never flagged a contradicted claim, so the skill was not shown. */
  evidence: number | null;
  finalTestCorrect: number;
};

export const SKILL_LABELS: Record<SkillId, string> = {
  controlled: "Controlled variables",
  repeated: "Repeated trials",
  range: "Range covered",
  evidence: "Used evidence",
};

export const SKILL_ORDER: readonly SkillId[] = ["controlled", "repeated", "range", "evidence"];

export type SkillAverage = { id: SkillId; label: string; average: number; n: number };

/** Class average per skill (students without a score for a skill are left out of that average). */
export function classAverages(students: readonly StudentRow[]): SkillAverage[] {
  return SKILL_ORDER.map((id) => {
    const values = students.map((s) => s[id]).filter((v): v is number => v !== null);
    const average = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    return { id, label: SKILL_LABELS[id], average, n: values.length };
  });
}

export function weakestSkill(averages: readonly SkillAverage[]): SkillAverage {
  return averages.filter((a) => a.n > 0).reduce((min, a) => (a.average < min.average ? a : min));
}

export function passCount(students: readonly StudentRow[]): number {
  return students.filter((s) => s.finalTestCorrect >= 2).length;
}
