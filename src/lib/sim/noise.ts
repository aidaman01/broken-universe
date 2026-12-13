import type { Rng } from "@/lib/rng";
import type { Outputs } from "./types";

/** Measurement noise: each output is multiplied by (1 + N(0, 0.01)), so roughly ±2%. */
export const NOISE_SD = 0.01;

export function applyNoise(outputs: Outputs, rng: Rng | undefined): Outputs {
  if (!rng) return outputs;
  const noisy: Outputs = {};
  for (const [key, value] of Object.entries(outputs) as [keyof Outputs, number][]) {
    noisy[key] = value * (1 + rng.gaussian(0, NOISE_SD));
  }
  return noisy;
}
