import { CONTROLS, DEG } from "@/lib/sim/controls";
import type { Setup, WorldId } from "@/lib/sim/types";
import { OBJECT_COLOURS, type ThemeColors } from "@/lib/ui/theme";

/**
 * Canvas drawings for each world. `x` is the world coordinate from the trajectory:
 * Drop Tower height (m), Pendulum angle (rad), Ramp distance travelled (m).
 * `x === null` draws the setup at rest, before a run.
 */
export function drawWorld(
  ctx: CanvasRenderingContext2D,
  worldId: WorldId,
  w: number,
  h: number,
  theme: ThemeColors,
  setup: Setup,
  x: number | null,
) {
  ctx.clearRect(0, 0, w, h);
  if (worldId === "drop-tower") drawDropTower(ctx, w, h, theme, setup, x ?? setup.height);
  else if (worldId === "pendulum") drawPendulum(ctx, w, h, theme, setup, x ?? setup.releaseAngle * DEG);
  else drawRamp(ctx, w, h, theme, setup, x ?? 0);
}

function objectColour(theme: ThemeColors, setup: Setup) {
  return OBJECT_COLOURS[theme.dark ? "dark" : "light"][setup.colour];
}

function label(ctx: CanvasRenderingContext2D, theme: ThemeColors, text: string, x: number, y: number, align: CanvasTextAlign = "left") {
  ctx.fillStyle = theme.muted;
  ctx.font = "500 11px Inter, ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function drawBall(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string, theme: ThemeColors) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.dark ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.18)";
  ctx.stroke();
  // soft highlight
  ctx.beginPath();
  ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fill();
}

function drawDropTower(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemeColors, setup: Setup, y: number) {
  const maxH = CONTROLS.height.max;
  const top = 18;
  const ground = h - 26;
  const toPx = (m: number) => ground - (m / maxH) * (ground - top);
  const rulerX = 52;
  const ballX = Math.min(w - 40, Math.max(rulerX + 90, w * 0.58));
  const r = setup.size === "large" ? 13 : 8;

  // ground
  ctx.fillStyle = theme.surface2;
  ctx.fillRect(0, ground, w, h - ground);
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, ground);
  ctx.lineTo(w, ground);
  ctx.stroke();

  // tower ruler with height marks
  ctx.strokeStyle = theme.muted;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rulerX, ground);
  ctx.lineTo(rulerX, toPx(maxH));
  ctx.stroke();
  for (let m = 0; m <= maxH; m += 5) {
    const py = toPx(m);
    const major = m % 10 === 0;
    ctx.beginPath();
    ctx.moveTo(rulerX, py);
    ctx.lineTo(rulerX + (major ? 10 : 5), py);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let m = 10; m <= maxH; m += 10) label(ctx, theme, `${m} m`, rulerX - 8, toPx(m), "right");

  // release platform
  const releaseY = toPx(setup.height);
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.5;
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rulerX, releaseY);
  ctx.lineTo(ballX - r - 4, releaseY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  label(ctx, theme, `${setup.height} m`, ballX + r + 8, releaseY);

  // ball: its bottom touches the ground at y = 0
  const cy = Math.min(toPx(Math.max(y, 0)), ground) - r;
  drawBall(ctx, ballX, cy, r, objectColour(theme, setup), theme);
}

function drawPendulum(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemeColors, setup: Setup, theta: number) {
  const pivotX = w / 2;
  const pivotY = 22;
  const maxPx = h - pivotY - 30;
  const len = Math.max(28, (setup.length / CONTROLS.length.max) * maxPx);
  const theta0 = setup.releaseAngle * DEG;

  // ceiling
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pivotX - 70, pivotY);
  ctx.lineTo(pivotX + 70, pivotY);
  ctx.stroke();

  // swing arc and release marker
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.35;
  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, len, Math.PI / 2 - theta0, Math.PI / 2 + theta0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(pivotX, pivotY + len + 14);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const bx = pivotX + len * Math.sin(theta);
  const by = pivotY + len * Math.cos(theta);
  ctx.strokeStyle = theme.ink;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = theme.ink;
  ctx.fill();
  drawBall(ctx, bx, by, 12, objectColour(theme, setup), theme);
  label(ctx, theme, `${setup.length.toFixed(1)} m · ${setup.releaseAngle}°`, 12, h - 14);
}

function drawRamp(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemeColors, setup: Setup, s: number) {
  const theta = setup.rampAngle * DEG;
  const slideLength = 2;
  const margin = 28;
  const baseY = h - 24;
  // Fit the 2 m slope (plus a little runway) into the canvas for any angle.
  const scale = Math.min((w - 2 * margin) / (Math.cos(theta) * slideLength * 1.15), (baseY - 18) / (Math.sin(theta) * slideLength * 1.15));
  const run = Math.cos(theta) * slideLength * scale;
  const rise = Math.sin(theta) * slideLength * scale;
  const startX = margin + (w - 2 * margin - run) / 2;
  const topX = startX;
  const topY = baseY - rise;
  const endX = startX + run;

  ctx.fillStyle = theme.surface2;
  ctx.beginPath();
  ctx.moveTo(topX, topY);
  ctx.lineTo(endX, baseY);
  ctx.lineTo(topX, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(topX, topY);
  ctx.lineTo(endX, baseY);
  ctx.moveTo(0, baseY);
  ctx.lineTo(w, baseY);
  ctx.stroke();

  // finish line at 2 m
  ctx.strokeStyle = theme.accent;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(endX, baseY - 30);
  ctx.lineTo(endX, baseY);
  ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, theme, `angle ${setup.rampAngle}°`, endX - 8, baseY + 12, "right");
  label(ctx, theme, "2 m", endX, baseY - 38, "center");

  // block, sitting on the slope
  const size = setup.size === "large" ? 24 : 16;
  // The block's front edge moves from one block-length down the slope to the 2 m finish line.
  const slopePx = slideLength * scale;
  const progress = Math.min(Math.max(s, 0), slideLength) / slideLength;
  const front = size + progress * (slopePx - size);
  const px = topX + Math.cos(theta) * front;
  const py = topY + Math.sin(theta) * front;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(theta);
  ctx.fillStyle = objectColour(theme, setup);
  ctx.strokeStyle = theme.dark ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.18)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-size, -size, size, size, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
