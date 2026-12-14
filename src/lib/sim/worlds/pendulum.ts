import { DEG } from "../controls";
import { DT, interpolateEvent, rk4Step, type State } from "../integrate";
import { applyNoise } from "../noise";
import { G0, type ActiveLaw, type Frame, type Setup, type SimResult, type World } from "../types";

const PERIODS = 5;
const MAX_TIME = 300;
const FPS = 60;

function effectiveGravity(active: ActiveLaw, setup: Setup, s: State): number {
  if (active?.law.gravity) return active.law.gravity({ t: s.t, x: s.x, v: s.v, setup, params: active.params });
  return G0;
}

export const pendulum: World = {
  id: "pendulum",
  name: "Pendulum",
  briefing: "Welcome to Planet Kepler-7. Something about swinging is probably different here. Find out what, or show that nothing is.",
  controls: ["mass", "length", "releaseAngle", "colour"],
  outputs: ["period"],
  primaryOutput: "period",

  simulate(setup, active, rng): SimResult {
    // x = angle θ (rad), v = dθ/dt. θ'' = −(g_eff / L) · sin θ, released from rest.
    const L = setup.length;
    const accel = (s: State) => -(effectiveGravity(active, setup, s) / L) * Math.sin(s.x);
    let s: State = { t: 0, x: setup.releaseAngle * DEG, v: 0 };
    const frames: Frame[] = [{ t: 0, x: s.x }];
    let nextFrame = 1 / FPS;
    // Zero crossings of θ: two per period. Time 5 full periods from the first crossing to the 11th.
    const crossings: number[] = [];
    while (crossings.length < 2 * PERIODS + 1 && s.t < MAX_TIME) {
      const n = rk4Step(s, accel, DT);
      if ((s.x > 0 && n.x <= 0) || (s.x < 0 && n.x >= 0)) {
        crossings.push(interpolateEvent(s, n, s.x, n.x).t);
      }
      s = n;
      if (s.t >= nextFrame) {
        frames.push({ t: s.t, x: s.x });
        nextFrame += 1 / FPS;
      }
    }
    if (crossings.length < 2 * PERIODS + 1) return { valid: false, outputs: {}, trajectory: frames };
    const period = (crossings[2 * PERIODS]! - crossings[0]!) / PERIODS;
    return { valid: true, outputs: applyNoise({ period }, rng), trajectory: frames };
  },
};
