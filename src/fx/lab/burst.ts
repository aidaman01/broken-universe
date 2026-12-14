import type { Body } from "../physics";

/**
 * "Run experiment" throws a handful of small balls out of the button. They fall under ordinary
 * gravity and are gone in about a second, so they don't compete with the experiment itself.
 */

type Ball = Body & { r: number; color: string; born: number };

const LIFE = 1.2; // s
const FADE = 0.4; // s
const GRAVITY = 1900; // px/s²

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let balls: Ball[] = [];
let raf = 0;
let last = 0;

function fit() {
  if (!canvas || !ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function ensureCanvas(): boolean {
  if (canvas && ctx) return true;
  canvas = document.createElement("canvas");
  canvas.className = "fx-burst";
  canvas.setAttribute("aria-hidden", "true");
  ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas = null;
    return false;
  }
  document.body.appendChild(canvas);
  fit();
  window.addEventListener("resize", fit);
  return true;
}

function frame(t: number) {
  if (!ctx || !canvas) return;
  const dt = Math.min(1 / 30, last ? (t - last) / 1000 : 1 / 60);
  last = t;
  const now = t / 1000;
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  balls = balls.filter((b) => now - b.born < LIFE && b.y < window.innerHeight + 40 && b.y > -40);
  for (const b of balls) {
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const age = now - b.born;
    ctx.globalAlpha = age > LIFE - FADE ? Math.max(0, (LIFE - age) / FADE) : 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = b.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (balls.length) raf = requestAnimationFrame(frame);
  else stopBursts();
}

export function burst(from: DOMRect): void {
  if (!ensureCanvas()) return;
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  // Same ball colours as the lab's own palette.
  const palette = dark ? ["#f87171", "#60a5fa", "#4ade80"] : ["#d32f2f", "#1d5fd6", "#15803d"];
  const born = performance.now() / 1000;
  for (let i = 0; i < 12; i++) {
    balls.push({
      x: from.left + from.width * (0.15 + 0.7 * Math.random()),
      y: from.top + 6,
      vx: (Math.random() - 0.5) * 480,
      vy: -(340 + Math.random() * 420),
      a: 0,
      va: 0,
      r: 2.5 + Math.random() * 3,
      color: palette[i % palette.length]!,
      born,
    });
  }
  if (!raf) {
    last = 0;
    raf = requestAnimationFrame(frame);
  }
}

export function stopBursts(): void {
  cancelAnimationFrame(raf);
  raf = 0;
  last = 0;
  balls = [];
  window.removeEventListener("resize", fit);
  canvas?.remove();
  canvas = null;
  ctx = null;
}
