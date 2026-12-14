import { stepSpring, springSettled, type Spring } from "../physics";
import { div, listen, runAll, type Cleanup } from "../dom";

/**
 * A "probe" that follows the cursor: a dot, a ring that lags behind on a spring, and a strobe trail
 * like a multi-flash photo of a falling ball. Over a button or link the ring wraps around it.
 * The normal cursor stays visible; this only decorates it.
 */

const INTERACTIVE = "a[href], button, [role='button'], label, select, input, textarea, summary";
const TRAIL = 9;
const TRAIL_LIFE = 450; // ms
const RING = 34; // px

export function startProbe({ trail: withTrail = true }: { trail?: boolean } = {}): Cleanup {
  const root = div("fx-probe");
  root.setAttribute("aria-hidden", "true");
  const trail = Array.from({ length: withTrail ? TRAIL : 0 }, () => div("fx-probe-trail", root));
  const ring = div("fx-probe-ring", root);
  const dot = div("fx-probe-dot", root);
  document.body.appendChild(root);

  const springs: Record<"x" | "y" | "w" | "h", Spring> = {
    x: { value: -100, velocity: 0 },
    y: { value: -100, velocity: 0 },
    w: { value: RING, velocity: 0 },
    h: { value: RING, velocity: 0 },
  };
  let mouse = { x: -100, y: -100 };
  let hovered: HTMLElement | null = null;
  let samples: { x: number; y: number; t: number }[] = [];
  let raf = 0;
  let last = 0;

  const setHovered = (el: HTMLElement | null) => {
    if (el === hovered) return;
    hovered = el;
    const radius = el ? getComputedStyle(el).borderRadius : "";
    ring.style.borderRadius = el ? `calc(${radius === "0px" ? "8px" : radius} + 6px)` : "999px";
    root.classList.toggle("fx-probe--wrap", Boolean(el));
  };

  const frame = (t: number) => {
    const dt = Math.min(1 / 30, last ? (t - last) / 1000 : 1 / 60);
    last = t;

    let target = { x: mouse.x, y: mouse.y, w: RING, h: RING };
    if (hovered?.isConnected) {
      const r = hovered.getBoundingClientRect();
      target = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width + 12, h: r.height + 12 };
    } else if (hovered) setHovered(null);

    let moving = false;
    for (const key of ["x", "y", "w", "h"] as const) {
      stepSpring(springs[key], target[key], 320, 30, dt);
      if (!springSettled(springs[key], target[key])) moving = true;
    }
    const { x, y, w, h } = springs;
    ring.style.width = `${w.value}px`;
    ring.style.height = `${h.value}px`;
    ring.style.transform = `translate3d(${x.value - w.value / 2}px, ${y.value - h.value / 2}px, 0)`;
    dot.style.transform = `translate3d(${mouse.x - 3}px, ${mouse.y - 3}px, 0)`;

    // Strobe trail: older flashes fade out.
    samples = samples.filter((s) => t - s.t < TRAIL_LIFE);
    trail.forEach((el, i) => {
      const s = samples[samples.length - 1 - i];
      if (!s) {
        el.style.opacity = "0";
        return;
      }
      el.style.opacity = String(0.55 * (1 - (t - s.t) / TRAIL_LIFE));
      el.style.transform = `translate3d(${s.x - 2.5}px, ${s.y - 2.5}px, 0)`;
    });

    if (moving || samples.length) raf = requestAnimationFrame(frame);
    else {
      raf = 0;
      last = 0;
    }
  };

  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const cleanups: Cleanup[] = [
    listen(window, "pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const first = !root.classList.contains("fx-probe--on");
      mouse = { x: e.clientX, y: e.clientY };
      if (first) {
        springs.x.value = mouse.x;
        springs.y.value = mouse.y;
        root.classList.add("fx-probe--on");
      }
      const prev = samples[samples.length - 1];
      const now = performance.now();
      if (withTrail && (!prev || (now - prev.t > 40 && Math.hypot(prev.x - mouse.x, prev.y - mouse.y) > 6))) {
        samples.push({ x: mouse.x, y: mouse.y, t: now });
        if (samples.length > TRAIL) samples.shift();
      }
      const target = e.target instanceof Element ? e.target.closest<HTMLElement>(INTERACTIVE) : null;
      setHovered(target);
      wake();
    }, { passive: true }),
    listen(document.documentElement, "pointerleave", () => root.classList.remove("fx-probe--on")),
    listen(window, "pointerdown", (e) => {
      if (e.pointerType === "touch") return;
      ring.animate([{ scale: "1" }, { scale: "0.82" }, { scale: "1" }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
    }, { passive: true }),
    listen(window, "scroll", wake, { passive: true }),
  ];

  return () => {
    cancelAnimationFrame(raf);
    runAll(cleanups);
    root.remove();
  };
}
