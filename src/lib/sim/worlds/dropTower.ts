import { frameSampler, integrateUntil } from "../integrate";
import { applyNoise } from "../noise";
import { G0, type ActiveLaw, type Setup, type SimResult, type World } from "../types";

const MAX_TIME = 120;

/** Gravity on the ball at height y (positive down). Normal physics: g0 everywhere. */
function gravityAt(active: ActiveLaw, setup: Setup, t: number, y: number, v: number): number {
  if (active?.law.gravity) return active.law.gravity({ t, x: y, v, setup, params: active.params });
  return G0;
}

export const dropTower: World = {
  id: "drop-tower",
  name: "Drop Tower",
  briefing: "Welcome to Planet Kepler-7. Something about falling is probably different here. Find out what, or show that nothing is.",
  controls: ["mass", "height", "colour", "size"],
  outputs: ["fallTime", "impactSpeed"],
  primaryOutput: "fallTime",

  simulate(setup, active, rng): SimResult {
    const sampler = frameSampler(60);
    // x = height above ground (m), v = dx/dt (negative while falling).
    const result = integrateUntil({
      start: { t: 0, x: setup.height, v: 0 },
      accel: (s) => -gravityAt(active, setup, s.t, Math.max(s.x, 0), s.v),
      event: (s) => s.x,
      maxTime: MAX_TIME,
      onStep: sampler.push,
    });
    sampler.finish(result.at);
    if (!result.hit) return { valid: false, outputs: {}, trajectory: sampler.frames };
    const outputs = applyNoise({ fallTime: result.at.t, impactSpeed: Math.abs(result.at.v) }, rng);
    return { valid: true, outputs, trajectory: sampler.frames };
  },
};
