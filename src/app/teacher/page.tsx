import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/Card";
import { SkillBarChart } from "@/components/teacher/SkillBarChart";
import sample from "@/data/sampleClass.json";
import { SKILL_LABELS, SKILL_ORDER, classAverages, passCount, weakestSkill, type StudentRow } from "@/lib/teacher";

export const metadata: Metadata = { title: "Teacher view" };

const students = sample.students as StudentRow[];
const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);

const WEAKEST_ADVICE: Record<string, string> = {
  controlled: "Try a starter where pairs of students may change only one control per run.",
  repeated: "Try asking every group to repeat one run before they write a claim.",
  range: "Try asking students to test the smallest and largest value of each control first.",
  evidence: "Try a discussion of a claim the class data disagrees with, and how to revise it.",
};

export default function TeacherPage() {
  const averages = classAverages(students);
  const weakest = weakestSkill(averages);
  const passed = passCount(students);

  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm font-medium text-accent">Teacher view</p>
        <span className="rounded-full border border-accent/50 bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">Sample data</span>
      </div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">How your class investigates</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Broken Universe scores the method, not only the answer. This page shows invented data for a class of {students.length} so you can see what a
        teacher would get. There are no accounts yet, so real sessions stay in each student&apos;s browser.
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card title="Class average per skill">
          <SkillBarChart data={averages} />
          <p className="mt-3 text-xs text-muted">
            Used evidence is averaged over the {averages.find((a) => a.id === "evidence")?.n} students whose claim the coach flagged as contradicted.
          </p>
        </Card>
        <div className="flex flex-col gap-6">
          <Card className="border-accent/40 bg-accent-soft/70">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">Focus next lesson</p>
            <p className="mt-2 text-lg font-semibold">
              Weakest class skill: {weakest.label} ({pct(weakest.average)})
            </p>
            <p className="mt-2 text-sm text-muted">{WEAKEST_ADVICE[weakest.id]}</p>
          </Card>
          <Card>
            <p className="text-sm text-muted">Passed the final test</p>
            <p className="mt-1 text-4xl font-semibold tabular-nums tracking-tight">
              {passed}
              <span className="text-xl text-muted"> of {students.length}</span>
            </p>
            <p className="mt-2 text-sm text-muted">2 of 3 predictions within 15% of the hidden law.</p>
          </Card>
        </div>
      </div>

      <Card title="Students" className="mt-6">
        <div className="-mx-5 overflow-x-auto px-5" tabIndex={0} role="region" aria-label="Student skill table, scrolls sideways on small screens">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <caption className="sr-only">Skill scores and final test result for each student (sample data)</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Student
                </th>
                {SKILL_ORDER.map((id) => (
                  <th key={id} scope="col" className="py-2 pr-3 text-right font-medium">
                    {SKILL_LABELS[id]}
                  </th>
                ))}
                <th scope="col" className="py-2 text-right font-medium">
                  Final test
                </th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {s.label}
                  </th>
                  {SKILL_ORDER.map((id) => (
                    <td key={id} className={`py-2 pr-3 text-right tabular-nums ${s[id] === null ? "text-muted" : ""}`}>
                      {pct(s[id])}
                    </td>
                  ))}
                  <td className="py-2 text-right tabular-nums">
                    {s.finalTestCorrect} of 3{" "}
                    <span className={`ml-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${s.finalTestCorrect >= 2 ? "bg-accent-soft text-accent" : "bg-surface-2 text-muted"}`}>
                      {s.finalTestCorrect >= 2 ? "Pass" : "Not yet"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">— means the skill was not shown: the coach never flagged a contradicted claim for that student.</p>
      </Card>

      <p className="mt-8 text-sm text-muted">
        <Link href="/" className="font-medium text-accent hover:underline">
          <span aria-hidden="true">← </span>Back home
        </Link>
      </p>
    </div>
  );
}
