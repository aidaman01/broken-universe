"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect } from "react";
import { browser } from "react-dom";
import { Card } from "@/components/Card";
import { ShareChallenge } from "@/components/ShareChallenge";
import { encodeChallenge } from "@/lib/challenge";
import { formatControlValue, formatOutput } from "@/lib/format";
import { TOLERANCE } from "@/lib/finalTest";
import { getLaw } from "@/lib/laws/registry";
import { computeSkills } from "@/lib/scoring";
import { createSession } from "@/lib/session/create";
import { studentRunCount } from "@/lib/session/reducer";
import { dispatch, getSession, setSession, useSession } from "@/lib/session/store";
import type { Session } from "@/lib/session/types";
import { CONTROLS } from "@/lib/sim/controls";
import { getWorld } from "@/lib/sim/worlds";
import { ThinkingTimeline } from "./ThinkingTimeline";

/** Ask for a grade of the student's statement once, after the test. No key → no grade. */
function useStatementGrade(session: Session | null) {
  const needsGrade = session?.phase === "report" && !!session.finalTest?.statement && !session.statementGrade && session.mode !== "judge";
  const key = needsGrade ? `${session!.seed}:${session!.finalTest!.statement}` : null;
  useEffect(() => {
    if (!key) return;
    const s = getSession();
    if (!s?.finalTest?.statement) return;
    const controller = new AbortController();
    // The route may retry once (up to two 6 s AI calls).
    const timer = setTimeout(() => controller.abort(), 14000);
    fetch("/api/grade-statement", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lawId: s.lawId, statement: s.finalTest.statement.slice(0, 500) }),
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { match?: "yes" | "partly" | "no"; feedback?: string } | null) => {
        if (data?.match && data.feedback) dispatch({ type: "setGrade", grade: { match: data.match, feedback: data.feedback } });
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => controller.abort();
  }, [key]);
}

export function ReportClient() {
  use(browser("The report reads the session saved in this browser."));
  const router = useRouter();
  const session = useSession();
  useStatementGrade(session);

  if (!session || session.phase !== "report" || !session.finalTest?.items) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">No finished mystery yet</h1>
        <p className="mt-3 text-muted">Finish a final test in the lab and your inquiry report will appear here.</p>
        <Link href="/" className="mt-8 inline-flex min-h-12 items-center rounded-xl bg-accent px-6 font-semibold text-accent-ink hover:bg-accent-strong">
          Choose a world
        </Link>
      </div>
    );
  }

  const world = getWorld(session.worldId);
  const law = getLaw(session.lawId);
  const test = session.finalTest;
  const items = test.items!;
  const skills = computeSkills(session);
  const control = law.id === "C0";
  const headline = control
    ? test.passed
      ? "Nothing was broken, and you showed it"
      : "Nothing was broken this time"
    : test.passed
      ? "You found the broken law"
      : "The law stayed hidden this time";

  const newMystery = () => {
    setSession(createSession(session.worldId));
    router.push(`/lab/${session.worldId}`);
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <p className="text-sm font-medium text-accent">Inquiry report · {world.name}</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {headline}
        </h1>
        <button
          type="button"
          onClick={newMystery}
          className="inline-flex min-h-12 items-center rounded-xl bg-accent px-6 font-semibold text-accent-ink shadow-sm hover:bg-accent-strong"
        >
          New mystery
        </button>
      </div>

      {session.fromChallenge && (
        <p className="mt-4 inline-flex flex-wrap gap-x-2 rounded-xl border border-accent/40 bg-accent-soft px-4 py-2 text-sm" role="note">
          <span className="font-semibold">Challenge {encodeChallenge(session.seed)}</span>
          <span className="tabular-nums">
            {test.correct} of 3 · {studentRunCount(session)} {studentRunCount(session) === 1 ? "run" : "runs"}
            {test.submittedAt !== undefined && ` · ${raceTime(test.submittedAt - session.createdAt)}`}
          </span>
          <span className="text-muted">Compare with your classmates: same law, same constants.</span>
        </p>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card className="flex flex-col justify-between">
          <div>
            <p className="text-sm text-muted">Final test</p>
            <p className="mt-1 text-5xl font-semibold tabular-nums tracking-tight">
              {test.correct}
              <span className="text-2xl text-muted"> of 3</span>
            </p>
            <p className={`mt-2 inline-flex rounded-full px-3 py-1 text-sm font-semibold ${test.passed ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink"}`}>
              {test.passed ? "Passed" : "Not passed"}
            </p>
          </div>
          <p className="mt-4 text-sm text-muted">Predictions within {Math.round(TOLERANCE * 100)}% count. 2 of 3 passes. Code checked every number.</p>
        </Card>

        <Card className="border-accent/40 bg-accent-soft/70">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">{control ? "Control world" : "The broken law"}</p>
          <p className="mt-2 text-lg font-medium leading-relaxed">{law.revealText(session.lawParams)}</p>
          {test.statement ? (
            <div className="mt-4 border-t border-accent/20 pt-4">
              <p className="text-sm text-muted">You wrote</p>
              <p className="mt-1">&ldquo;{test.statement}&rdquo;</p>
              {session.statementGrade && (
                <p className="mt-2 text-sm">
                  <span className="font-semibold">
                    {session.statementGrade.match === "yes" ? "Matches the law." : session.statementGrade.match === "partly" ? "Partly matches." : "Doesn't match yet."}
                  </span>{" "}
                  {session.statementGrade.feedback}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">You didn&apos;t describe the law in words this time.</p>
          )}
        </Card>
      </div>

      <Card title="Your predictions" className="mt-6">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Your predictions table">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Setup
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  You predicted
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Actual
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Result
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => (
                <tr key={i} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-3 pr-3 text-left font-normal">
                    <span className="font-semibold">{String.fromCharCode(65 + i)}</span>
                    <span className="ml-2 text-muted">{world.controls.map((c) => `${CONTROLS[c].label} ${formatControlValue(c, item.setup[c])}`).join(" · ")}</span>
                  </th>
                  <td className="py-3 pr-3 text-right tabular-nums">{item.prediction === null ? "—" : formatOutput(world.primaryOutput, item.prediction)}</td>
                  <td className="py-3 pr-3 text-right font-medium tabular-nums">{formatOutput(world.primaryOutput, item.truth)}</td>
                  <td className="py-3 text-right">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.correct ? "bg-accent-soft text-accent" : "bg-surface-2 text-muted"}`}>
                      {item.correct ? "Within 15%" : "Missed"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="How your thinking changed" className="mt-6">
        <ThinkingTimeline session={session} />
      </Card>

      <Card title="How you investigated" className="mt-6">
        <ul className="space-y-5">
          {skills.map((skill) => (
            <li key={skill.id}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{skill.label}</span>
                <span className="text-sm font-semibold tabular-nums">{skill.score === null ? "—" : `${Math.round(skill.score * 100)}%`}</span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2"
                role="meter"
                aria-label={skill.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={skill.score === null ? undefined : Math.round(skill.score * 100)}
              >
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.round((skill.score ?? 0) * 100)}%` }} />
              </div>
              <p className="mt-2 text-sm text-muted">{skill.sentence}</p>
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button type="button" onClick={newMystery} className="inline-flex min-h-12 items-center rounded-xl bg-accent px-6 font-semibold text-accent-ink hover:bg-accent-strong">
          New mystery
        </button>
        <Link href="/" className="font-medium text-accent hover:underline">
          Try another world
        </Link>
      </div>
      {session.mode !== "judge" && <ShareChallenge worldId={session.worldId} seed={session.seed} className="mt-6" />}
    </div>
  );
}

/** "4 min 05 s" from milliseconds. */
function raceTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return min > 0 ? `${min} min ${String(sec).padStart(2, "0")} s` : `${sec} s`;
}
