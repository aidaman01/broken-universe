"use client";

import { useEffect, useRef, useState } from "react";
import type { Frame, Setup, WorldId } from "@/lib/sim/types";
import { usePrefersReducedMotion, useThemeColors } from "@/lib/ui/theme";
import { drawWorld } from "./draw";

export type Playback = { key: number; frames: Frame[]; setup: Setup };

/** Playback is capped at about 3 seconds; long runs are sped up by a whole-number factor. */
export const MAX_PLAYBACK_S = 3;
export function speedFactor(duration: number): number {
  return duration <= MAX_PLAYBACK_S ? 1 : Math.ceil(duration / MAX_PLAYBACK_S);
}

function sampleAt(frames: Frame[], t: number): number {
  if (frames.length === 0) return 0;
  if (t <= frames[0]!.t) return frames[0]!.x;
  const last = frames[frames.length - 1]!;
  if (t >= last.t) return last.x;
  let lo = 0;
  let hi = frames.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid]!.t <= t) lo = mid;
    else hi = mid;
  }
  const a = frames[lo]!;
  const b = frames[hi]!;
  return a.x + ((t - a.t) / (b.t - a.t)) * (b.x - a.x);
}

const HEIGHT = 280;

export function SimCanvas({
  worldId,
  setup,
  playback,
  label,
  height = HEIGHT,
}: {
  worldId: WorldId;
  setup: Setup;
  playback: Playback | null;
  label: string;
  height?: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const theme = useThemeColors();
  const reducedMotion = usePrefersReducedMotion();
  // Current animation state, read by the draw loop.
  const [anim, setAnim] = useState<{ key: number; x: number; done: boolean } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Run the animation whenever a new playback arrives.
  useEffect(() => {
    if (!playback || playback.frames.length === 0) return;
    const frames = playback.frames;
    const duration = frames[frames.length - 1]!.t;
    const speed = speedFactor(duration);
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      // Reduced motion: jump straight to the final frame.
      const simT = reducedMotion ? duration : ((now - start) / 1000) * speed;
      const done = simT >= duration;
      setAnim({ key: playback.key, x: sampleAt(frames, Math.min(simT, duration)), done });
      if (!done) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playback, reducedMotion]);

  const showingRun = playback && anim && anim.key === playback.key && sameSetup(playback.setup, setup) ? anim : null;
  const drawSetup = showingRun ? playback!.setup : setup;
  const drawX = showingRun ? showingRun.x : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWorld(ctx, worldId, width, height, theme, drawSetup, drawX);
  }, [width, height, theme, worldId, drawSetup, drawX]);

  const duration = playback?.frames.at(-1)?.t ?? 0;
  const speed = playback ? speedFactor(duration) : 1;
  const playing = showingRun && !showingRun.done;

  return (
    <div ref={wrapRef} className="relative">
      <canvas ref={canvasRef} role="img" aria-label={label} style={{ width: "100%", height }} className="block rounded-xl" />
      {playback && (
        <span className="absolute bottom-3 right-3 rounded-full border border-border bg-surface/90 px-2.5 py-1 text-xs font-medium tabular-nums text-muted">
          {playing ? "Playing · " : ""}
          {speed > 1 ? `×${speed} speed` : "Real time"}
        </span>
      )}
    </div>
  );
}

function sameSetup(a: Setup, b: Setup) {
  return (Object.keys(a) as (keyof Setup)[]).every((k) => a[k] === b[k]);
}
