"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { Card } from "@/components/Card";
import { ShareChallenge } from "@/components/ShareChallenge";
import { readLabRequest, type LabRequest } from "@/lib/challenge";
import { parseClaim, wordNudge } from "@/lib/coach/client";
import { speakOutput } from "@/lib/format";
import { createSession, sessionLaw } from "@/lib/session/create";
import { canStartFinalTest, runsNeeded, studentRunCount } from "@/lib/session/reducer";
import { dispatch, getSession, setSession, useSession } from "@/lib/session/store";
import { JUDGE_BANNER, createJudgeSession } from "@/lib/session/judge";
import type { Session } from "@/lib/session/types";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import type { ControlId, OutputId, Setup, WorldId } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";
import { ClaimBox } from "./ClaimBox";
import { CoachCard } from "./CoachCard";
import { ControlsPanel } from "./ControlsPanel";
import { FinalTestPanel } from "./FinalTestPanel";
import { JudgeTour } from "./JudgeTour";
import { LogTable } from "./LogTable";
import { ReadyCard } from "./ReadyCard";
import { ScatterGraph } from "./ScatterGraph";
import { SimCanvas, type Playback } from "./SimCanvas";

function wantsFresh(s: Session | null, worldId: WorldId, req: LabRequest) {
  if (!s || s.worldId !== worldId || s.mode !== req.mode || s.phase === "report") return true;
  // A challenge link replaces the current session unless it is that same challenge.
  return req.challengeSeed !== null && s.seed !== req.challengeSeed;
}

function initialSetup(s: Session | null): Setup {
  return s?.runs.at(-1)?.setup ?? DEFAULT_SETUP;
}

export function LabClient({ worldId }: { worldId: WorldId }) {
  use(browser("The lab keeps its session in this browser."));
  const params = useSearchParams();
  const router = useRouter();
  // Judge mode is a fixed Drop Tower session; elsewhere the flag is ignored. A challenge link fixes the seed.
  const { mode, challengeSeed, badChallenge } = readLabRequest(params, worldId);
  const request: LabRequest = { mode, challengeSeed, badChallenge };
  const world = getWorld(worldId);

  useEffect(() => {
    const req: LabRequest = { mode, challengeSeed, badChallenge: false };
    if (!wantsFresh(getSession(), worldId, req)) return;
    if (mode === "judge") setSession(createJudgeSession());
    else if (challengeSeed !== null) setSession(createSession(worldId, { seed: challengeSeed, fromChallenge: true }));
    else setSession(createSession(worldId));
  }, [worldId, mode, challengeSeed]);

  const session = useSession();
  const ready = session && !wantsFresh(session, worldId, request) ? session : null;

  // Controls start from the last logged run; reset when a new session starts (new seed).
  const [setupState, setSetupState] = useState<{ seed: number | null; setup: Setup }>(() => ({ seed: ready?.seed ?? null, setup: initialSetup(ready) }));
  const setup = ready && setupState.seed !== ready.seed ? initialSetup(ready) : setupState.setup;
  const setSetup = (next: Setup) => setSetupState({ seed: ready?.seed ?? null, setup: next });

  const [playback, setPlayback] = useState<Playback | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [axes, setAxes] = useState<{ x: ControlId; y: OutputId }>({ x: world.controls[0]!, y: world.primaryOutput });
  const [tourHidden, setTourHidden] = useState(false);
  const [tourAxesSet, setTourAxesSet] = useState(false);

  // When a new templated nudge appears, ask the AI to word it (normal mode only). The template stays on failure.
  const nudgeSeq = ready?.activeNudge?.source === "template" ? ready.activeNudge.seq : null;
  useEffect(() => {
    if (nudgeSeq === null) return;
    const s = getSession();
    const nudge = s?.activeNudge;
    if (!s || !nudge || nudge.seq !== nudgeSeq || s.mode === "judge") return;
    let cancelled = false;
    void wordNudge(s, world, nudge).then((text) => {
      if (!cancelled && text) dispatch({ type: "nudgeWorded", seq: nudgeSeq, text });
    });
    return () => {
      cancelled = true;
    };
  }, [nudgeSeq, world]);

  if (!ready) return <LabSkeleton />;

  const inFinalTest = ready.phase === "finalTest";

  const submitClaim = async (text: string) => {
    const { parsed, source } = await parseClaim(text, world, ready.mode);
    dispatch({ type: "submitHypothesis", text, parsed, source });
  };

  const run = () => {
    dispatch({ type: "run", setup, timestamp: Date.now() });
    const after = getSession();
    const last = after?.runs.at(-1);
    if (!after || !last) return;
    const { trajectory } = world.simulate(setup, sessionLaw(after));
    setPlayback({ key: last.number, frames: trajectory, setup });
    const value = last.outputs[world.primaryOutput];
    setAnnouncement(
      last.valid && value !== undefined
        ? `Run ${last.number}: ${OUTPUT_WORDS[world.primaryOutput]} ${speakOutput(world.primaryOutput, value)}`
        : `Run ${last.number}: the block did not slide`,
    );
  };

  const startFinalTest = () => {
    dispatch({ type: "startFinalTest" });
    setAnnouncement("Final test started. Predict the result for three new setups.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submitFinalTest = (predictions: (number | null)[], statement: string) => {
    dispatch({ type: "submitFinalTest", predictions, statement, timestamp: Date.now() });
    router.push("/report");
  };

  const runs = studentRunCount(ready);
  const judge = ready.mode === "judge";
  // The tour step follows progress: first run, then a claim, then enough runs, then the test.
  const tourStep = !judge || inFinalTest ? 0 : runs === 0 ? 1 : ready.hypotheses.length === 0 ? 2 : !canStartFinalTest(ready) ? 3 : 4;
  if (tourStep === 3 && !tourAxesSet) {
    // Step 3 of the tour: show height against fall time.
    setTourAxesSet(true);
    setAxes({ x: "height", y: "fallTime" });
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-10">
      {judge && (
        <p className="mb-6 rounded-xl border border-accent/40 bg-accent-soft px-4 py-3 text-sm font-medium" role="note">
          {JUDGE_BANNER}
          {tourHidden && !inFinalTest && (
            <button type="button" onClick={() => setTourHidden(false)} className="ml-2 font-semibold text-accent underline-offset-2 hover:underline">
              Show the tour
            </button>
          )}
        </p>
      )}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-accent">Planet Kepler-7 · {world.name}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{inFinalTest ? "Final test" : "Find the broken law"}</h1>
        </div>
        <p className="text-sm text-muted tabular-nums">
          {ready.fromChallenge && <span className="font-medium text-accent">Challenge · </span>}
          {runs} {runs === 1 ? "run" : "runs"} so far
          {ready.runs.length > runs && <span> · {ready.runs.length - runs} example</span>}
        </p>
      </div>
      {badChallenge && (
        <p className="mb-6 rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm" role="note">
          That challenge code didn&apos;t work. Check the link and try again.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="min-w-0 space-y-6">
          {inFinalTest && ready.finalTest ? (
            <FinalTestPanel world={world} setups={ready.finalTest.setups} onSubmit={submitFinalTest} />
          ) : (
            <>
              <Card className="border-accent/30 bg-accent-soft/60">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">Briefing</p>
                <p className="mt-2 leading-relaxed">{world.briefing}</p>
              </Card>

              <Card title="Experiment" id="experiment">
                <div className="-mx-1 mb-5 overflow-hidden rounded-xl border border-border bg-bg">
                  <SimCanvas
                    worldId={worldId}
                    setup={setup}
                    playback={playback}
                    label={`${world.name} animation. ${announcement || "Set the controls and press Run."}`}
                  />
                </div>
                <ControlsPanel world={world} setup={setup} onChange={setSetup} onRun={run} />
              </Card>
            </>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <CoachCard nudge={inFinalTest ? null : ready.activeNudge} silent={inFinalTest} onDismiss={() => dispatch({ type: "dismissNudge" })} />
          {!inFinalTest && (
            <>
              <Card title="My claim" id="claim">
                <ClaimBox hypotheses={ready.hypotheses} onSubmit={submitClaim} placeholder={CLAIM_PLACEHOLDERS[worldId]} />
              </Card>
              <div id="ready" className="scroll-mt-24">
              <ReadyCard runs={runs} needed={runsNeeded(ready)} hasClaim={ready.hypotheses.length > 0} onStart={startFinalTest} highlight={canStartFinalTest(ready)} />
              </div>
            </>
          )}
          <Card title="Graph" id="graph">
            <ScatterGraph world={world} runs={ready.runs} xKey={axes.x} yKey={axes.y} onAxesChange={(x, y) => setAxes({ x, y })} />
          </Card>
          <Card title="Log" id="log" action={<span className="text-xs text-muted">Newest first</span>}>
            <LogTable world={world} runs={ready.runs} highlight={inFinalTest ? undefined : ready.activeNudge?.runs} />
          </Card>
          <p className="text-sm text-muted">
            <Link href="/" className="font-medium text-accent hover:underline">
              <span aria-hidden="true">← </span>Leave the lab
            </Link>
            <span className="ml-2">Your progress is saved in this browser.</span>
          </p>
          {!judge && !inFinalTest && <ShareChallenge worldId={worldId} seed={ready.seed} />}
        </div>
      </div>

      {tourStep > 0 && !tourHidden && <JudgeTour step={tourStep} onHide={() => setTourHidden(true)} onStartTest={startFinalTest} />}
      {tourStep > 0 && !tourHidden && <div className="h-56 sm:h-0" aria-hidden="true" />}

      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}

const CLAIM_PLACEHOLDERS: Record<WorldId, string> = {
  "drop-tower": "For example: Heavier balls fall faster.",
  pendulum: "For example: Longer pendulums swing more slowly.",
  ramp: "For example: Steeper ramps are faster.",
};

const OUTPUT_WORDS: Record<OutputId, string> = {
  fallTime: "fall time",
  impactSpeed: "impact speed",
  period: "period",
  slideTime: "slide time",
};

export function LabSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10" aria-busy="true">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-surface-2" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="h-[32rem] animate-pulse rounded-2xl bg-surface-2" />
        <div className="h-[32rem] animate-pulse rounded-2xl bg-surface-2" />
      </div>
      <p className="sr-only">Loading the lab…</p>
    </div>
  );
}
