import { describe, expect, it } from "vitest";
import sample from "@/data/sampleClass.json";
import { classAverages, passCount, weakestSkill, type StudentRow } from "@/lib/teacher";

const students = sample.students as StudentRow[];

describe("teacher view sample data", () => {
  it("has 24 anonymous students with every skill in range", () => {
    expect(students).toHaveLength(24);
    for (const s of students) {
      expect(s.label).toMatch(/^Student \d{2}$/);
      for (const v of [s.controlled, s.repeated, s.range, s.evidence]) {
        if (v === null) continue;
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      expect([0, 0.5, 1]).toContain(s.repeated);
      expect(s.finalTestCorrect).toBeGreaterThanOrEqual(0);
      expect(s.finalTestCorrect).toBeLessThanOrEqual(3);
    }
  });

  it("averages each skill over the students who have it and finds the weakest", () => {
    const rows: StudentRow[] = [
      { id: "a", label: "Student 01", controlled: 1, repeated: 0, range: 0.5, evidence: null, finalTestCorrect: 3 },
      { id: "b", label: "Student 02", controlled: 0.5, repeated: 0.5, range: 0.7, evidence: 1, finalTestCorrect: 1 },
    ];
    const avg = classAverages(rows);
    expect(avg.map((a) => [a.id, a.average, a.n])).toEqual([
      ["controlled", 0.75, 2],
      ["repeated", 0.25, 2],
      ["range", 0.6, 2],
      ["evidence", 1, 1],
    ]);
    expect(weakestSkill(avg).id).toBe("repeated");
    expect(passCount(rows)).toBe(1);
  });

  it("the sample class's weakest skill is repeated trials", () => {
    expect(weakestSkill(classAverages(students)).id).toBe("repeated");
  });
});
