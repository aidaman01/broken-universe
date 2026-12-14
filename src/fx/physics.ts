/** Tiny, DOM-free physics for the effects. Units: px, px/s, degrees. */

export type Body = { x: number; y: number; vx: number; vy: number; a: number; va: number };

export type LetterParams = {
  /** Spring pulling the letter back home (1/s²). */
  stiffness: number;
  damping: number;
  /** How far the cursor reaches (px). */
  radius: number;
  /** Cursor push at point-blank range (px/s²). */
  strength: number;
  angularStiffness: number;
  angularDamping: number;
  /** How much sideways speed tips the letter over (deg/s² per px/s). */
  spin: number;
  /** Angle the letter settles at (deg). */
  restAngle: number;
  /** true: pulled toward the cursor instead of pushed away. */
  attract: boolean;
};

export const newBody = (): Body => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0 });

/**
 * Acceleration on a body from a cursor. (dx, dy) points from the cursor to the body.
 * Strongest close up, zero at `radius`, softened right on top of the cursor so it doesn't jitter.
 */
export function cursorForce(dx: number, dy: number, radius: number, strength: number, attract: boolean): [number, number] {
  const d = Math.hypot(dx, dy);
  if (d === 0 || d >= radius) return [0, 0];
  const falloff = (1 - d / radius) ** 2;
  const soften = Math.min(1, d / 24);
  const f = strength * falloff * soften * (attract ? -1 : 1);
  return [(dx / d) * f, (dy / d) * f];
}

/**
 * One semi-implicit Euler step for a letter. Position is measured from the letter's home.
 * `cursor` is the cursor position relative to the same home, or null when there is no cursor.
 */
export function stepLetter(b: Body, cursor: { x: number; y: number } | null, k: LetterParams, dt: number): void {
  let ax = -k.stiffness * b.x - k.damping * b.vx;
  let ay = -k.stiffness * b.y - k.damping * b.vy;
  if (cursor) {
    const [fx, fy] = cursorForce(b.x - cursor.x, b.y - cursor.y, k.radius, k.strength, k.attract);
    ax += fx;
    ay += fy;
  }
  b.vx += ax * dt;
  b.vy += ay * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const alpha = -k.angularStiffness * (b.a - k.restAngle) - k.angularDamping * b.va + b.vx * k.spin;
  b.va += alpha * dt;
  b.a += b.va * dt;
}

export function isSettled(b: Body, restAngle: number): boolean {
  return (
    Math.abs(b.x) + Math.abs(b.y) < 0.05 &&
    Math.abs(b.vx) + Math.abs(b.vy) < 0.5 &&
    Math.abs(b.a - restAngle) < 0.05 &&
    Math.abs(b.va) < 0.5
  );
}

/** A damped spring toward `target`, for smooth following (cursor ring, parallax). */
export type Spring = { value: number; velocity: number };

export function stepSpring(s: Spring, target: number, stiffness: number, damping: number, dt: number): void {
  s.velocity += (-stiffness * (s.value - target) - damping * s.velocity) * dt;
  s.value += s.velocity * dt;
}

export const springSettled = (s: Spring, target: number) => Math.abs(s.value - target) < 0.1 && Math.abs(s.velocity) < 0.5;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
