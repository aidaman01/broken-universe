import type { ActiveLaw, Setup, World } from "./types";

/** Noiseless primary output, or null if the run has no valid result. */
export function primaryValue(world: World, setup: Setup, active: ActiveLaw): number | null {
  const result = world.simulate(setup, active);
  if (!result.valid) return null;
  return result.outputs[world.primaryOutput] ?? null;
}

/** |normal − hidden| / hidden, both noiseless. Null if either run is invalid. */
export function separation(world: World, setup: Setup, active: ActiveLaw): number | null {
  const normal = primaryValue(world, setup, null);
  const hidden = primaryValue(world, setup, active);
  if (normal === null || hidden === null || hidden === 0) return null;
  return Math.abs(normal - hidden) / hidden;
}
