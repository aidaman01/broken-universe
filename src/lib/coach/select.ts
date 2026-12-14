import type { Detection, Mode, Nudge } from "@/lib/session/types";

/** At most one nudge per this many runs. */
export const NUDGE_GAP = 3;
/** The same detector does not speak again within this many runs. */
export const REPEAT_GAP = 6;

export type SelectContext = {
  /** Detections in selection order (see DETECTOR_ORDER). */
  detections: Detection[];
  /** Runs in the log now. */
  runCount: number;
  /** Nudges already shown, oldest first. */
  history: Nudge[];
  mode: Mode;
  trigger: "run" | "hypothesis";
};

/**
 * Speaking rules: first allowed detection wins. Normally at most one nudge per 3 runs and no detector
 * repeats within 6 runs. A claim the log already contradicts is raised as soon as the claim is
 * submitted. Judge mode skips the cooldowns so the demo is quick.
 */
export function selectNudge({ detections, runCount, history, mode, trigger }: SelectContext): Detection | null {
  if (detections.length === 0) return null;
  if (mode === "judge") return detections[0]!;

  const last = history.at(-1);
  const globalCooldown = last !== undefined && runCount - last.atRun < NUDGE_GAP;

  for (const d of detections) {
    const immediate = d.id === "CLAIM_CONTRADICTED" && trigger === "hypothesis";
    if (immediate) return d;
    if (globalCooldown) continue;
    const previous = [...history].reverse().find((n) => n.id === d.id);
    if (previous && runCount - previous.atRun < REPEAT_GAP) continue;
    return d;
  }
  return null;
}
