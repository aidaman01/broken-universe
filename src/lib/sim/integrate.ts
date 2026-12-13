/**
 * Fixed-step RK4 integrator for one-dimensional second-order motion: x'' = accel(t, x, v).
 * Events (ground contact, zero crossing, end of ramp) are located by linear interpolation
 * inside the step where the event function changes sign, so timings are accurate well under 1%.
 */

export const DT = 1 / 240;

export type State = { t: number; x: number; v: number };
export type Accel = (s: State) => number;

export function rk4Step(s: State, accel: Accel, dt: number = DT): State {
  const a1 = accel(s);
  const s2 = { t: s.t + dt / 2, x: s.x + (s.v * dt) / 2, v: s.v + (a1 * dt) / 2 };
  const a2 = accel(s2);
  const s3 = { t: s.t + dt / 2, x: s.x + (s2.v * dt) / 2, v: s.v + (a2 * dt) / 2 };
  const a3 = accel(s3);
  const s4 = { t: s.t + dt, x: s.x + s3.v * dt, v: s.v + a3 * dt };
  const a4 = accel(s4);
  return {
    t: s.t + dt,
    x: s.x + (dt / 6) * (s.v + 2 * s2.v + 2 * s3.v + s4.v),
    v: s.v + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4),
  };
}

/** Linear interpolation between two states at the root of the event function f (f(a) and f(b) differ in sign). */
export function interpolateEvent(a: State, b: State, fa: number, fb: number): State {
  const w = fa === fb ? 1 : fa / (fa - fb);
  return {
    t: a.t + w * (b.t - a.t),
    x: a.x + w * (b.x - a.x),
    v: a.v + w * (b.v - a.v),
  };
}

export type IntegrateOptions = {
  start: State;
  accel: Accel;
  /** Event fires when this crosses zero (sign change from the previous step). */
  event: (s: State) => number;
  maxTime: number;
  dt?: number;
  /** Optional: called for every step, used to sample an animation trajectory. */
  onStep?: (s: State) => void;
};

export type IntegrateResult = { hit: true; at: State } | { hit: false; at: State };

/** Integrate until the event function crosses zero or maxTime is reached. */
export function integrateUntil(opts: IntegrateOptions): IntegrateResult {
  const dt = opts.dt ?? DT;
  let s = opts.start;
  let f = opts.event(s);
  opts.onStep?.(s);
  while (s.t < opts.maxTime) {
    const n = rk4Step(s, opts.accel, dt);
    const fn = opts.event(n);
    if ((f > 0 && fn <= 0) || (f < 0 && fn >= 0)) {
      const at = interpolateEvent(s, n, f, fn);
      opts.onStep?.(at);
      return { hit: true, at };
    }
    s = n;
    f = fn;
    opts.onStep?.(s);
  }
  return { hit: false, at: s };
}

/** Keeps roughly `fps` frames per simulated second for animation, plus the final frame. */
export function frameSampler(fps = 60) {
  const frames: { t: number; x: number }[] = [];
  let nextT = 0;
  return {
    frames,
    push(s: State) {
      if (s.t + 1e-9 >= nextT) {
        frames.push({ t: s.t, x: s.x });
        nextT = s.t + 1 / fps;
      }
    },
    finish(s: State) {
      const last = frames[frames.length - 1];
      if (!last || last.t !== s.t) frames.push({ t: s.t, x: s.x });
    },
  };
}
