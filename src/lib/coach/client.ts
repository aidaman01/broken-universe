"use client";

/**
 * Browser side of the AI features. Every call has a 6-second timeout and a deterministic fallback,
 * and only sends the student's logged numbers and words: never the law id or its parameters.
 */
import type { Nudge, ParsedHypothesis, Run, Session } from "@/lib/session/types";
import type { World } from "@/lib/sim/types";
import { fallbackParse } from "./fallbackParser";
import { checkNudge } from "./safety";

const TIMEOUT_MS = 6000;

async function postJson(url: string, body: unknown): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** The rows the coach may see: the runs the nudge cites plus the most recent ones, at most 8. */
export function relevantRows(world: World, runs: Run[], cited: number[]) {
  const picked = new Map<number, Run>();
  for (const n of cited) {
    const r = runs.find((x) => x.number === n);
    if (r) picked.set(n, r);
  }
  for (const r of [...runs].reverse()) {
    if (picked.size >= 8) break;
    picked.set(r.number, r);
  }
  return [...picked.values()]
    .sort((a, b) => a.number - b.number)
    .map((r) => ({
      number: r.number,
      setup: Object.fromEntries(world.controls.map((c) => [c, r.setup[c]])),
      outputs: Object.fromEntries(world.outputs.filter((o) => r.outputs[o] !== undefined).map((o) => [o, r.outputs[o]!])),
    }));
}

/** Ask the coach API to word a nudge. Returns safe AI text, or null to keep the template. */
export async function wordNudge(session: Session, world: World, nudge: Nudge): Promise<string | null> {
  if (session.mode === "judge") return null;
  try {
    const hypothesis = session.hypotheses.at(-1);
    const data = (await postJson("/api/coach", {
      detectorId: nudge.id,
      worldId: world.id,
      controls: world.controls,
      outputs: world.outputs,
      rows: relevantRows(world, session.runs, nudge.runs),
      ...(hypothesis ? { hypothesisText: hypothesis.text.slice(0, 300) } : {}),
    })) as { source?: string; text?: string };
    if (data.source !== "ai" || typeof data.text !== "string") return null;
    const safe = checkNudge(data.text, new Set(session.runs.map((r) => r.number)));
    return safe.ok ? safe.text : null;
  } catch {
    return null;
  }
}

/** Read a claim with the hypothesis API, or with the rule-based parser in judge mode or on failure. */
export async function parseClaim(text: string, world: World, mode: Session["mode"]): Promise<{ parsed: ParsedHypothesis; source: "ai" | "rules" }> {
  if (mode === "judge") return { parsed: fallbackParse(text, world), source: "rules" };
  try {
    const data = (await postJson("/api/hypothesis", { text: text.slice(0, 300), worldId: world.id, controls: world.controls, outputs: world.outputs })) as {
      source?: string;
      parsed?: ParsedHypothesis;
    };
    if (data.parsed && (data.source === "ai" || data.source === "rules")) return { parsed: data.parsed, source: data.source };
  } catch {
    // fall through
  }
  return { parsed: fallbackParse(text, world), source: "rules" };
}
