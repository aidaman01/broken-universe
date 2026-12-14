/**
 * The "broken planet" drawn in 3D on a canvas: a sphere that spins on its own tilted axis
 * (bands, craters, a storm and two glowing cracks move across its face), a ring made of hundreds
 * of particles with a snapped gap that sheds debris, and moons that pass in front of and behind it.
 *
 * Units: positions are in planet radii; `project` turns a 3D point into screen offsets.
 */

export type RGB = [number, number, number];
export type Palette = { accent: RGB; light: RGB; deep: RGB; glow: RGB; bg: RGB; coral: RGB; dark: boolean };
export type Detail = "full" | "mini";

export type PlanetInput = {
  /** Seconds since the last frame. */
  dt: number;
  /** Seconds since start (for twinkles and pulses). */
  time: number;
  /** 0..1: how close the cursor is. Spins things up. */
  near: number;
  /** -1..1: cursor direction, for parallax depth. */
  px: number;
  py: number;
};

/* ---------- Colours ---------- */

let parser: CanvasRenderingContext2D | null = null;

function toRGB(css: string, fallback: RGB): RGB {
  parser ??= document.createElement("canvas").getContext("2d");
  if (!parser || !css) return fallback;
  parser.fillStyle = "#000";
  parser.fillStyle = css;
  const v = String(parser.fillStyle);
  if (v.startsWith("#")) {
    const n = parseInt(v.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = v.match(/[\d.]+/g);
  return m && m.length >= 3 ? [Number(m[0]), Number(m[1]), Number(m[2])] : fallback;
}

const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];
const MAGMA_CORE: RGB = [255, 236, 214];
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const rgba = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

/** The app's theme colours, read from its CSS variables (so light and dark mode both work). */
export function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const accent = toRGB(css.getPropertyValue("--accent").trim(), [99, 102, 241]);
  const bg = toRGB(css.getPropertyValue("--bg").trim(), [11, 12, 26]);
  const coral = toRGB(css.getPropertyValue("--fx-coral-glow").trim(), [255, 122, 89]);
  const dark = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2] < 128;
  return {
    accent,
    bg,
    coral,
    dark,
    light: mix(accent, WHITE, 0.55),
    deep: mix(accent, BLACK, 0.62),
    glow: dark ? mix(accent, WHITE, 0.45) : mix(accent, WHITE, 0.15),
  };
}

/* ---------- 3D ---------- */

const ELEV = (17.6 * Math.PI) / 180; // we look at the ring plane from a little above
const ROLL = (-18 * Math.PI) / 180; // and the whole system leans left
const cE = Math.cos(ELEV);
const sE = Math.sin(ELEV);
const cR = Math.cos(ROLL);
const sR = Math.sin(ROLL);

/** 3D (y = the planet's spin axis) → [screen x, screen y, depth]. Depth > 0 faces the viewer. */
function project(x: number, y: number, z: number): [number, number, number] {
  const y1 = y * cE - z * sE;
  const z1 = y * sE + z * cE;
  const sx = x;
  const sy = -y1;
  return [sx * cR - sy * sR, sx * sR + sy * cR, z1];
}

const onSphere = (lat: number, lon: number): [number, number, number] => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];

/** Small seeded random, so the ring and stars look the same on every visit. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- The model ---------- */

const GAP = (34 * Math.PI) / 180; // the snapped part of the ring
const BANDS: [number, number, number][] = [
  // latitude, half-width, tone (-1 dark .. 1 light)
  [-0.95, 0.06, -1],
  [-0.68, 0.09, 0.8],
  [-0.42, 0.05, -1],
  [-0.2, 0.1, 0.6],
  [0.06, 0.06, -0.8],
  [0.3, 0.11, 1],
  [0.58, 0.05, -1],
  [0.82, 0.08, 0.6],
];
const CRATERS: [number, number, number][] = [
  [0.5, 0.9, 0.13], [-0.3, 1.7, 0.09], [0.15, 2.6, 0.16], [-0.6, 3.4, 0.11],
  [0.62, 4.2, 0.08], [-0.05, 5.0, 0.12], [-0.75, 5.8, 0.07], [0.35, 3.0, 0.06],
];
const STORM: [number, number, number] = [-0.32, 4.6, 0.22];
// Two cracks on opposite sides, so one is always in view while the planet turns.
const CRACKS: [number, number][][] = [
  [[0.78, 0.05], [0.55, 0.22], [0.4, 0.02], [0.2, 0.2], [-0.04, 0.03], [-0.26, 0.22], [-0.46, 0.08], [-0.72, 0.26]],
  [[0.4, 0.02], [0.33, -0.2], [0.27, -0.34]],
  [[-0.04, 0.03], [-0.01, 0.3], [0.06, 0.46]],
  [[0.62, 3.2], [0.42, 3.38], [0.2, 3.22], [0.0, 3.42], [-0.22, 3.28], [-0.5, 3.46]],
  [[0.2, 3.22], [0.16, 3.0]],
];

type Particle = { r: number; t: number; size: number; alpha: number; shade: number; y: number; coral: boolean };
type Debris = { r: number; t: number; y: number; vr: number; vt: number; vy: number; rot: number; vrot: number; age: number; life: number; w: number; h: number };
type Sparkle = { x: number; y: number; size: number; phase: number; speed: number };

export function createPlanet(canvas: HTMLCanvasElement, detail: Detail) {
  const full = detail === "full";
  const ctx = canvas.getContext("2d");
  const rand = seeded(full ? 7 : 11);
  let palette = readPalette();
  let size = 0; // CSS px
  let dpr = 1;

  const particles: Particle[] = [];
  const count = full ? 900 : 110;
  for (let i = 0; i < count; i++) {
    const inner = rand() < 0.3;
    const r = inner ? 1.42 + rand() * 0.18 : 1.66 + rand() * 0.27;
    let t = rand() * Math.PI * 2;
    if (t < GAP) t += GAP + rand() * 0.02; // keep the gap empty
    // Some coral grains, more of them toward the snapped gap (heated where the ring broke).
    const nearGap = Math.min(t - GAP, Math.PI * 2 - t) < 0.5;
    const coral = rand() < (nearGap ? 0.35 : 0.08);
    particles.push({ r, t, size: 0.35 + rand() * (full ? 0.9 : 0.5), alpha: 0.35 + rand() * 0.65, shade: rand(), y: (rand() - 0.5) * 0.03, coral });
  }
  const debris: Debris[] = [];
  const sparkles: Sparkle[] = full
    ? Array.from({ length: 9 }, () => ({ x: rand(), y: rand(), size: 0.6 + rand() * 1.4, phase: rand() * 6.28, speed: 0.8 + rand() * 1.6 }))
    : [{ x: 0.86, y: 0.12, size: 1, phase: 0, speed: 1.4 }];
  // Every other glint is coral.
  const sparkleCoral = (i: number) => i % 2 === 1 || !full;
  const trail: [number, number, number][] = [];

  let spin = 0; // planet's turn on its axis
  let ringTurn = 0; // the ring turns slowly too
  let moonA = 0.6;
  let moonB = 3.6;
  let debrisClock = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    size = rect.width;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(size * dpr));
    canvas.height = Math.max(1, Math.round(size * dpr));
  };

  const spawnDebris = () => {
    const atEnd = rand() < 0.5;
    debris.push({
      r: 1.66 + rand() * 0.27,
      t: (atEnd ? GAP - 0.04 : 0.04) + (rand() - 0.5) * 0.05,
      y: (rand() - 0.5) * 0.04,
      vr: 0.03 + rand() * 0.07,
      vt: (atEnd ? -1 : 1) * (0.02 + rand() * 0.05),
      vy: (rand() - 0.5) * 0.06,
      rot: rand() * 6.28,
      vrot: (rand() - 0.5) * 3,
      age: 0,
      life: 3 + rand() * 3,
      w: 0.03 + rand() * 0.05,
      h: 0.012 + rand() * 0.02,
    });
  };
  if (full) for (let i = 0; i < 14; i++) {
    spawnDebris();
    const d = debris[debris.length - 1]!;
    d.age = rand() * d.life;
  }

  function draw(input: PlanetInput) {
    if (!ctx || size === 0) return;
    const { dt, time, near } = input;
    const speed = 1 + near * 2.6;
    spin += dt * speed * ((Math.PI * 2) / 14);
    ringTurn += dt * speed * ((Math.PI * 2) / 70);
    moonA += dt * speed * ((Math.PI * 2) / 9);
    moonB -= dt * speed * ((Math.PI * 2) / 16); // the moon that goes the wrong way

    const S = size;
    const R = S * (full ? 0.19 : 0.24);
    const cx = S / 2;
    const cy = S / 2;
    const P = palette;
    // Parallax: far things move against the cursor, near things with it.
    const far = full ? { x: -input.px * S * 0.012, y: -input.py * S * 0.012 } : { x: 0, y: 0 };
    const mid = full ? { x: input.px * S * 0.006, y: input.py * S * 0.006 } : { x: 0, y: 0 };
    const front = full ? { x: input.px * S * 0.011, y: input.py * S * 0.011 } : { x: 0, y: 0 };
    const at = (o: { x: number; y: number }, x: number, y: number, z: number) => {
      const [sx, sy, d] = project(x, y, z);
      return [cx + o.x + sx * R, cy + o.y + sy * R, d] as const;
    };

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);

    /* Halo and sparkles (far layer) */
    if (full) {
      const pulse = 0.85 + 0.15 * Math.sin(time * 1.2);
      const halo = ctx.createRadialGradient(cx + far.x, cy + far.y, R * 0.6, cx + far.x, cy + far.y, S * 0.48);
      halo.addColorStop(0, rgba(P.accent, (P.dark ? 0.34 : 0.22) * pulse * (0.8 + near * 0.4)));
      halo.addColorStop(1, rgba(P.accent, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, S, S);
      // A coral sunset glow behind the planet's lower right, breathing out of step with the halo.
      const warm = ctx.createRadialGradient(cx + far.x + R * 0.7, cy + far.y + R * 0.6, R * 0.2, cx + far.x + R * 0.5, cy + far.y + R * 0.4, S * 0.36);
      warm.addColorStop(0, rgba(P.coral, (P.dark ? 0.3 : 0.22) * (0.85 + 0.15 * Math.sin(time * 0.9 + 2))));
      warm.addColorStop(1, rgba(P.coral, 0));
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, S, S);
    }
    sparkles.forEach((s, i) => {
      const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase));
      const x = s.x * S + far.x;
      const y = s.y * S + far.y;
      const len = s.size * (full ? 5 : 2.2);
      const tint = sparkleCoral(i) ? P.coral : P.glow;
      ctx.strokeStyle = rgba(tint, a * 0.7);
      ctx.lineWidth = full ? 0.8 : 0.6;
      ctx.beginPath();
      ctx.moveTo(x - len, y);
      ctx.lineTo(x + len, y);
      ctx.moveTo(x, y - len);
      ctx.lineTo(x, y + len);
      ctx.stroke();
      ctx.fillStyle = rgba(tint, a);
      ctx.beginPath();
      ctx.arc(x, y, s.size * (full ? 0.9 : 0.5), 0, Math.PI * 2);
      ctx.fill();
    });

    /* Orbits, ring, moons: split into the half behind the planet and the half in front */
    const ringFill = (from: number, to: number, r1: number, r2: number, alpha: number) => {
      const steps = full ? 40 : 18;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = from + ((to - from) * i) / steps;
        const [x, y] = at(front, r2 * Math.cos(t), 0, r2 * Math.sin(t));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const t = from + ((to - from) * i) / steps;
        const [x, y] = at(front, r1 * Math.cos(t), 0, r1 * Math.sin(t));
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = rgba(P.accent, alpha);
      ctx.fill();
    };

    const ringHalf = (back: boolean) => {
      // Solid bands under the particles, skipping the gap (which turns with the ring).
      const g0 = ringTurn % (Math.PI * 2);
      const segs: [number, number][] = back ? [[Math.PI, Math.PI * 2]] : [[0, Math.PI]];
      for (const [a, b] of segs) {
        // Split each half around the gap.
        const cuts = [a, b];
        for (const edge of [g0, g0 + GAP, g0 - Math.PI * 2, g0 + GAP - Math.PI * 2, g0 + Math.PI * 2, g0 + GAP + Math.PI * 2]) {
          if (edge > a && edge < b) cuts.push(edge);
        }
        cuts.sort((p, q) => p - q);
        for (let i = 0; i < cuts.length - 1; i++) {
          const m = (cuts[i]! + cuts[i + 1]!) / 2;
          const rel = (((m - g0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          if (rel < GAP) continue;
          ringFill(cuts[i]!, cuts[i + 1]!, 1.66, 1.93, full ? (P.dark ? 0.2 : 0.16) : 0.55);
          ringFill(cuts[i]!, cuts[i + 1]!, 1.42, 1.6, full ? (P.dark ? 0.09 : 0.08) : 0.25);
        }
      }
      // Particles.
      for (const p of particles) {
        const t = p.t + ringTurn;
        const s = Math.sin(t);
        if (back ? s >= 0 : s < 0) continue;
        const [x, y, d] = at(front, p.r * Math.cos(t), p.y, p.r * s);
        const c = p.coral ? mix(P.coral, WHITE, p.shade * 0.3) : mix(P.accent, P.light, p.shade);
        ctx.fillStyle = rgba(c, p.alpha * (0.75 + 0.25 * d));
        const r = p.size * (full ? S / 520 : S / 40) * (1 + 0.15 * d);
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // Debris drifting out of the gap.
      for (const f of debris) {
        const t = f.t + ringTurn;
        const s = Math.sin(t);
        if (back ? s >= 0 : s < 0) continue;
        const [x, y] = at(front, f.r * Math.cos(t), f.y, f.r * s);
        const fade = Math.min(1, f.age / 0.4) * Math.max(0, 1 - f.age / f.life);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f.rot);
        // Debris leaves the break still glowing coral and cools as it drifts away.
        ctx.fillStyle = rgba(mix(P.coral, P.light, Math.min(1, f.age / f.life) * 0.8), 0.9 * fade);
        ctx.fillRect((-f.w * R) / 2, (-f.h * R) / 2, f.w * R, f.h * R);
        ctx.restore();
      }
      // Moon A rides just outside the ring.
      const ma = at(front, 2.06 * Math.cos(moonA), 0.04, 2.06 * Math.sin(moonA));
      if (back === Math.sin(moonA) < 0) {
        const mr = R * (full ? 0.12 : 0.17);
        const g = ctx.createRadialGradient(ma[0] - mr * 0.4, ma[1] - mr * 0.4, mr * 0.1, ma[0], ma[1], mr);
        g.addColorStop(0, rgba(WHITE, 0.95));
        g.addColorStop(0.45, rgba(P.light, 1));
        g.addColorStop(1, rgba(P.deep, 1));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ma[0], ma[1], mr, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!full) return;
      // Outer dashed orbit and moon B, which orbits the wrong way and leaves a faint trail.
      ctx.setLineDash([R * 0.05, R * 0.08]);
      ctx.strokeStyle = rgba(P.dark ? P.light : P.accent, 0.32);
      ctx.lineWidth = Math.max(0.6, R * 0.012);
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const t = (back ? Math.PI : 0) + (Math.PI * i) / 48;
        const [x, y] = at(front, 2.32 * Math.cos(t), 0, 2.32 * Math.sin(t));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < trail.length; i++) {
        const [tx, ty, tz] = trail[i]!;
        if (back ? tz >= 0 : tz < 0) continue;
        ctx.fillStyle = rgba(P.coral, (i / trail.length) * 0.45);
        ctx.beginPath();
        ctx.arc(tx, ty, R * 0.03 * (i / trail.length + 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
      const mb = at(front, 2.32 * Math.cos(moonB), 0, 2.32 * Math.sin(moonB));
      if (back === Math.sin(moonB) < 0) {
        const mr = R * 0.14;
        ctx.shadowColor = rgba(P.coral, 0.8);
        ctx.shadowBlur = R * 0.18;
        ctx.fillStyle = rgba(P.bg, 1);
        ctx.strokeStyle = rgba(P.coral, 1);
        ctx.lineWidth = Math.max(1, R * 0.045);
        ctx.beginPath();
        ctx.arc(mb[0], mb[1], mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = rgba(P.coral, 1);
        ctx.beginPath();
        ctx.arc(mb[0], mb[1], mr * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    ringHalf(true);

    /* The planet */
    const px0 = cx + mid.x;
    const py0 = cy + mid.y;
    // Atmosphere.
    const atmo = ctx.createRadialGradient(px0, py0, R * 0.96, px0, py0, R * (full ? 1.22 : 1.3));
    atmo.addColorStop(0, rgba(P.glow, P.dark ? 0.45 : 0.3));
    atmo.addColorStop(1, rgba(P.glow, 0));
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(px0, py0, R * 1.3, 0, Math.PI * 2);
    ctx.fill();
    // Coral back-light on the night side, like a sunset seen through the atmosphere: a soft glow
    // centred behind the lower right, so only its edge peeks out around the planet.
    const bx = px0 + R * 0.45;
    const by = py0 + R * 0.42;
    const dusk = ctx.createRadialGradient(bx, by, R * 0.35, bx, by, R * 1.05);
    dusk.addColorStop(0, rgba(P.coral, P.dark ? 0.75 : 0.6));
    dusk.addColorStop(1, rgba(P.coral, 0));
    ctx.fillStyle = dusk;
    ctx.beginPath();
    ctx.arc(bx, by, R * 1.05, 0, Math.PI * 2);
    ctx.fill();
    // Body, lit from the upper left.
    const body = ctx.createRadialGradient(px0 - R * 0.38, py0 - R * 0.42, R * 0.08, px0, py0, R * 1.15);
    body.addColorStop(0, rgba(mix(P.light, WHITE, 0.35)));
    body.addColorStop(0.42, rgba(P.accent));
    body.addColorStop(1, rgba(P.deep));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(px0, py0, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(px0, py0, R, 0, Math.PI * 2);
    ctx.clip();
    const sp = (lat: number, lon: number) => {
      const [x, y, z] = onSphere(lat, lon + spin);
      const [sx, sy, d] = project(x, y, z);
      return [px0 + sx * R, py0 + sy * R, d] as const;
    };
    // Cloud bands: wavy strips that drift across the face as it turns.
    const steps = full ? 44 : 20;
    for (const [lat, hw, tone] of BANDS) {
      const top: (readonly [number, number])[] = [];
      const bottom: (readonly [number, number])[] = [];
      for (let i = 0; i <= steps; i++) {
        const lam = -Math.PI + (Math.PI * 2 * i) / steps; // longitude relative to the view
        const lon = lam - spin; // longitude on the planet's surface (what moves)
        const wob = 0.035 * Math.sin(3 * lon + lat * 7) + 0.018 * Math.sin(7 * lon - lat * 3);
        const a = sp(lat + hw + wob, lam - spin);
        const b = sp(lat - hw + wob * 0.8, lam - spin);
        if (a[2] > 0 && b[2] > 0) {
          top.push([a[0], a[1]]);
          bottom.push([b[0], b[1]]);
        }
      }
      if (top.length < 2) continue;
      ctx.beginPath();
      top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(bottom[i]![0], bottom[i]![1]);
      ctx.closePath();
      ctx.fillStyle = tone > 0 ? rgba(WHITE, 0.09 * tone + (full ? 0.02 : 0.04)) : rgba(P.deep, -0.22 * tone);
      ctx.fill();
    }
    // Craters and a storm (full detail only).
    const circleOnSphere = (lat: number, lon: number, rad: number) => {
      const c = onSphere(lat, lon + spin);
      const [, , d] = project(...c);
      if (d < 0.05) return null;
      // Tangent directions at the centre.
      const e1 = [Math.cos(lon + spin), 0, -Math.sin(lon + spin)];
      const e2 = [-Math.sin(lat) * Math.sin(lon + spin), Math.cos(lat), -Math.sin(lat) * Math.cos(lon + spin)];
      const pts: [number, number][] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const x = c[0] * Math.cos(rad) + (e1[0]! * Math.cos(a) + e2[0]! * Math.sin(a)) * Math.sin(rad);
        const y = c[1] * Math.cos(rad) + (e1[1]! * Math.cos(a) + e2[1]! * Math.sin(a)) * Math.sin(rad);
        const z = c[2] * Math.cos(rad) + (e1[2]! * Math.cos(a) + e2[2]! * Math.sin(a)) * Math.sin(rad);
        const [sx, sy] = project(x, y, z);
        pts.push([px0 + sx * R, py0 + sy * R]);
      }
      return { pts, d };
    };
    const blob = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    };
    if (full) {
      const storm = circleOnSphere(...STORM);
      if (storm) {
        blob(storm.pts);
        ctx.fillStyle = rgba(WHITE, 0.1 * storm.d);
        ctx.fill();
        const inner = circleOnSphere(STORM[0], STORM[1], STORM[2] * 0.5);
        if (inner) {
          blob(inner.pts);
          ctx.fillStyle = rgba(P.deep, 0.18 * inner.d);
          ctx.fill();
        }
      }
      for (const [lat, lon, rad] of CRATERS) {
        const cr = circleOnSphere(lat, lon, rad);
        if (!cr) continue;
        blob(cr.pts);
        ctx.fillStyle = rgba(P.deep, 0.32 * Math.min(1, cr.d * 1.5));
        ctx.fill();
        ctx.strokeStyle = rgba(WHITE, 0.16 * cr.d);
        ctx.lineWidth = Math.max(0.6, R * 0.012);
        ctx.stroke();
      }
    }
    // The cracks: a glowing seam with a dark core.
    const glowPulse = 0.65 + 0.35 * Math.sin(time * 2.3) * Math.sin(time * 0.7 + 1);
    const crackPaths: [number, number][][] = [];
    for (const line of CRACKS) {
      let run: [number, number][] = [];
      for (const [lat, lon] of line) {
        const [x, y, d] = sp(lat, lon);
        if (d > 0.02) run.push([x, y]);
        else {
          if (run.length > 1) crackPaths.push(run);
          run = [];
        }
      }
      if (run.length > 1) crackPaths.push(run);
    }
    const strokeRuns = () => {
      ctx.beginPath();
      for (const run of crackPaths) run.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    };
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // 1. Hot light escaping from the fissure (amber, so it shows on a light or a dark planet).
    ctx.shadowColor = rgba(P.coral, 0.95);
    ctx.shadowBlur = R * (full ? 0.3 : 0.35) * (0.7 + near * 0.6);
    ctx.strokeStyle = rgba(P.coral, (0.6 + near * 0.35) * glowPulse);
    ctx.lineWidth = Math.max(full ? 2.6 : 1.5, R * 0.11);
    strokeRuns();
    ctx.shadowBlur = 0;
    // 2. The dark edges of the rift.
    ctx.strokeStyle = rgba(mix(P.deep, BLACK, 0.5), 0.85);
    ctx.lineWidth = Math.max(full ? 1.5 : 0.9, R * 0.05);
    strokeRuns();
    // 3. A white-hot core that pulses.
    ctx.strokeStyle = rgba(MAGMA_CORE, 0.6 + 0.4 * glowPulse);
    ctx.lineWidth = Math.max(full ? 0.9 : 0.6, R * 0.02);
    strokeRuns();
    // Night side and limb darkening.
    const shade = ctx.createRadialGradient(px0 - R * 0.32, py0 - R * 0.36, R * 0.3, px0 - R * 0.1, py0 - R * 0.1, R * 1.35);
    shade.addColorStop(0, rgba(BLACK, 0));
    shade.addColorStop(0.62, rgba(BLACK, 0.06));
    shade.addColorStop(1, rgba(BLACK, P.dark ? 0.55 : 0.45));
    ctx.fillStyle = shade;
    ctx.fillRect(px0 - R, py0 - R, R * 2, R * 2);
    // A soft glint.
    const spec = ctx.createRadialGradient(px0 - R * 0.45, py0 - R * 0.48, 0, px0 - R * 0.45, py0 - R * 0.48, R * 0.38);
    spec.addColorStop(0, rgba(WHITE, 0.28));
    spec.addColorStop(1, rgba(WHITE, 0));
    ctx.fillStyle = spec;
    ctx.fillRect(px0 - R, py0 - R, R * 2, R * 2);
    ctx.restore();
    // A thin lit rim on the upper left.
    ctx.strokeStyle = rgba(WHITE, 0.3);
    ctx.lineWidth = Math.max(0.6, R * 0.02);
    ctx.beginPath();
    ctx.arc(px0, py0, R - ctx.lineWidth / 2, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();

    ringHalf(false);

    /* Advance debris and the wrong-way moon's trail */
    if (full) {
      debrisClock += dt;
      for (const f of debris) {
        f.age += dt;
        f.r += f.vr * dt;
        f.t += f.vt * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
      }
      for (let i = debris.length - 1; i >= 0; i--) if (debris[i]!.age > debris[i]!.life) debris.splice(i, 1);
      while (debrisClock > 0.3) {
        debrisClock -= 0.3;
        if (debris.length < 22) spawnDebris();
      }
      const mb = at(front, 2.32 * Math.cos(moonB), 0, 2.32 * Math.sin(moonB));
      trail.push([mb[0], mb[1], mb[2]]);
      if (trail.length > 18) trail.shift();
    }
  }

  return {
    draw,
    resize,
    refreshPalette: () => {
      palette = readPalette();
    },
  };
}
