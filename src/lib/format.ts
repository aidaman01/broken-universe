import { CONTROLS, OUTPUTS } from "@/lib/sim/controls";
import type { ControlId, OutputId, Setup } from "@/lib/sim/types";

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Decimal places that match a control's step (0.1 → 1, 1 → 0). */
export function stepDecimals(step: number): number {
  const s = String(step);
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
}

export function formatControlValue(id: ControlId, value: Setup[ControlId]): string {
  const def = CONTROLS[id];
  if (def.kind === "categorical") return capitalise(String(value));
  const n = Number(value).toFixed(stepDecimals(def.step));
  return def.unit === "°" ? `${n}°` : `${n} ${def.unit}`;
}

export function formatNumber(id: OutputId, value: number): string {
  return value.toFixed(OUTPUTS[id].decimals);
}

export function formatOutput(id: OutputId, value: number | undefined): string {
  if (value === undefined) return "—";
  return `${formatNumber(id, value)} ${OUTPUTS[id].unit}`;
}

/** Words for screen readers: "3.12 seconds". */
export function speakOutput(id: OutputId, value: number): string {
  const unit = OUTPUTS[id].unit;
  const words: Record<string, string> = { s: "seconds", "m/s": "metres per second" };
  return `${formatNumber(id, value)} ${words[unit] ?? unit}`;
}

export function roundToStep(value: number, step: number, min: number, max: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  const decimals = stepDecimals(step);
  return Number((Math.round((clamped - min) / step) * step + min).toFixed(decimals));
}
