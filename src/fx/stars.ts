import { markRoot, listen, runAll, type Cleanup, type StyleJar } from "./dom";
import { mix, readPalette, rgba, type Palette, type RGB } from "./planet";

/**
 * A real night sky instead of a grid of dots: stars at random places, of different sizes, brightness
 * and colour (blue-white, white, warm), soft glows on the bright ones, cross-shaped glints on the
 * brightest few, gentle twinkling, depth when the cursor moves, and the odd shooting star.
 */

type Star = { x: number; y: number; r: number; a: number; c: RGB; depth: number; tw: number; phase: number; glow: boolean; spikes: boolean };

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Star colours: real star tints on a dark sky; ink-coloured "stars" on the light theme. */
function tints(p: Palette): RGB[] {
  // Two tints in each list are coral, so about one star in three or four burns coral.
  if (p.dark) return [[255, 255, 255], [214, 224, 255], [190, 205, 255], [255, 236, 214], mix(p.accent, [255, 255, 255], 0.4), p.coral, mix(p.coral, [255, 255, 255], 0.35)];
  return [p.accent, mix(p.accent, [0, 0, 0], 0.35), mix(p.accent, [255, 255, 255], 0.2), [110, 96, 150], mix(p.coral, [0, 0, 0], 0.15), mix(p.coral, [0, 0, 0], 0.3)];
}

function makeStars(width: number, height: number, p: Palette, seed: number, density: number): Star[] {
  const rand = seeded(seed);
  const colours = tints(p);
  const n = Math.round((width * height) / density);
  const stars: Star[] = [];
  for (let i = 0; i < n; i++) {
    const roll = rand();
    // Most stars are faint pinpricks; a few are bright, and a very few sparkle.
    const spikes = roll > 0.975;
    const glow = spikes || roll > 0.86;
    const r = spikes ? 1.5 + rand() * 0.9 : glow ? 0.9 + rand() * 0.7 : 0.35 + rand() * 0.55;
    stars.push({
      x: rand() * width,
      y: rand() * height,
      r,
      a: spikes ? 0.95 : glow ? 0.75 + rand() * 0.25 : 0.35 + rand() * 0.5,
      c: colours[Math.floor(rand() * colours.length)]!,
      depth: 0.25 + rand() * 0.75,
      tw: 0.6 + rand() * 2.2,
      phase: rand() * Math.PI * 2,
      glow,
      spikes,
    });
  }
  return stars;
}

/** Draws one star. `k` is its brightness this moment (0..1). */
function drawStar(ctx: CanvasRenderingContext2D, s: Star, x: number, y: number, k: number, dark: boolean) {
  const alpha = s.a * k * (dark ? 1 : 0.75);
  if (s.glow) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, s.r * (s.spikes ? 6 : 4));
    g.addColorStop(0, rgba(s.c, alpha * 0.55));
    g.addColorStop(1, rgba(s.c, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s.r * (s.spikes ? 6 : 4), 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.spikes) {
    // Diffraction glints: a thin cross that fades toward its tips.
    const len = s.r * 7 * (0.75 + 0.25 * k);
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
      const g = ctx.createLinearGradient(x - dx * len, y - dy * len, x + dx * len, y + dy * len);
      g.addColorStop(0, rgba(s.c, 0));
      g.addColorStop(0.5, rgba(s.c, alpha * 0.8));
      g.addColorStop(1, rgba(s.c, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(0.6, s.r * 0.35);
      ctx.beginPath();
      ctx.moveTo(x - dx * len, y - dy * len);
      ctx.lineTo(x + dx * len, y + dy * len);
      ctx.stroke();
    }
  }
  ctx.fillStyle = rgba(s.glow ? [255, 255, 255] : s.c, Math.min(1, alpha * (s.glow ? 1.1 : 1)));
  ctx.beginPath();
  ctx.arc(x, y, s.r, 0, Math.PI * 2);
  ctx.fill();
}

/* ---------------- Home hero: a live sky on a canvas ---------------- */

type Meteor = { x: number; y: number; vx: number; vy: number; age: number; life: number };

export function startHeroStars(section: HTMLElement): Cleanup {
  const canvas = document.createElement("canvas");
  canvas.className = "fx-sky";
  canvas.setAttribute("aria-hidden", "true");
  section.prepend(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return () => {};
  }
  const unmark = markRoot("stars");

  let palette = readPalette();
  let stars: Star[] = [];
  let w = 0;
  let h = 0;
  let dpr = 1;
  const resize = () => {
    const r = section.getBoundingClientRect();
    w = r.width;
    h = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    stars = makeStars(w, h, palette, 2026, 2300);
  };
  resize();

  const target = { x: 0, y: 0 };
  const cur = { x: 0, y: 0 };
  let meteor: Meteor | null = null;
  let nextMeteor = 3 + Math.random() * 5;
  let raf = 0;
  let last = 0;
  let drawnAt = 0;
  let visible = true;
  const start = performance.now();

  const frame = (t: number) => {
    raf = 0;
    if (!visible) return;
    if (t - drawnAt >= 1000 / 40 - 2) {
      const dt = Math.min(1 / 15, last ? (t - last) / 1000 : 1 / 40);
      last = t;
      drawnAt = t;
      const time = (t - start) / 1000;
      const k = 1 - Math.exp(-dt * 3);
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        // Bright stars scintillate faster; faint ones breathe slowly.
        const wave = 0.5 + 0.5 * Math.sin(time * s.tw * (s.glow ? 1.6 : 1) + s.phase);
        const twinkle = 0.55 + 0.45 * wave * wave;
        drawStar(ctx, s, s.x + cur.x * s.depth * 16, s.y + cur.y * s.depth * 12, twinkle, palette.dark);
      }

      // Now and then, a shooting star.
      nextMeteor -= dt;
      if (!meteor && nextMeteor <= 0) {
        const fromLeft = Math.random() < 0.5;
        meteor = {
          x: fromLeft ? w * (0.05 + Math.random() * 0.35) : w * (0.6 + Math.random() * 0.35),
          y: h * (0.03 + Math.random() * 0.25),
          vx: (fromLeft ? 1 : -1) * (520 + Math.random() * 260),
          vy: 230 + Math.random() * 140,
          age: 0,
          life: 0.75 + Math.random() * 0.35,
        };
        nextMeteor = 7 + Math.random() * 8;
      }
      if (meteor) {
        meteor.age += dt;
        meteor.x += meteor.vx * dt;
        meteor.y += meteor.vy * dt;
        const fade = Math.sin(Math.PI * Math.min(1, meteor.age / meteor.life));
        const tail = 0.16;
        const g = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail);
        const c: RGB = palette.dark ? [255, 255, 255] : palette.accent;
        g.addColorStop(0, rgba(c, 0.9 * fade));
        g.addColorStop(1, rgba(c, 0));
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(meteor.x, meteor.y);
        ctx.lineTo(meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail);
        ctx.stroke();
        if (meteor.age >= meteor.life) meteor = null;
      }
    }
    raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };

  const ro = new ResizeObserver(resize);
  ro.observe(section);
  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    if (visible) run();
  });
  io.observe(section);
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  const onScheme = () => {
    palette = readPalette();
    resize();
  };
  scheme.addEventListener("change", onScheme);

  const cleanups: Cleanup[] = [
    unmark,
    listen(window, "pointermove", (e) => {
      if (e.pointerType === "touch") return;
      target.x = (e.clientX / window.innerWidth - 0.5) * -2;
      target.y = (e.clientY / window.innerHeight - 0.5) * -2;
    }, { passive: true }),
  ];

  run();
  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    scheme.removeEventListener("change", onScheme);
    runAll(cleanups);
    canvas.remove();
  };
}

/* ---------------- Lab and teacher: a still sky that twinkles in two layers ---------------- */

/** Paints a tile of stars once and returns it as an image URL for CSS. */
function starTile(size: number, p: Palette, seed: number): string {
  const canvas = document.createElement("canvas");
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = size * scale;
  canvas.height = size * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "none";
  ctx.scale(scale, scale);
  // Fewer, quieter stars than the hero, so the page stays easy to read.
  for (const s of makeStars(size, size, p, seed, 3800)) {
    // Keep glows and glints away from the tile edge so the repeat doesn't cut them.
    const pad = s.r * (s.spikes ? 8 : 5);
    if (s.x < pad || s.y < pad || s.x > size - pad || s.y > size - pad) continue;
    drawStar(ctx, s, s.x, s.y, 0.85, p.dark);
  }
  return `url("${canvas.toDataURL("image/png")}")`;
}

/** Sets two star tiles on <main>; fx.css lays them out and fades them in and out of step. */
export function startStarTiles(main: HTMLElement, jar: StyleJar): Cleanup {
  const paint = () => {
    const p = readPalette();
    jar.set(main, "--fx-stars-a", starTile(560, p, 41));
    jar.set(main, "--fx-stars-b", starTile(790, p, 97));
  };
  paint();
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", paint);
  return () => scheme.removeEventListener("change", paint);
}
