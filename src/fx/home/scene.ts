import { clamp } from "../physics";
import { listen, runAll, type Cleanup, type StyleJar } from "../dom";

/**
 * Hero sky: a soft glow under the cursor and a layer of stars that drifts against it (parallax).
 * The look lives in fx.css (.starfield::before and ::after); this only feeds it CSS variables.
 */
export function startSky(section: HTMLElement, jar: StyleJar): Cleanup {
  const target = { px: 0, py: 0, gx: 0, gy: 0 };
  const cur = { ...target };
  let raf = 0;
  let last = 0;

  const frame = (t: number) => {
    const dt = Math.min(1 / 30, last ? (t - last) / 1000 : 1 / 60);
    last = t;
    const slow = 1 - Math.exp(-dt * 6);
    const fast = 1 - Math.exp(-dt * 14);
    cur.px += (target.px - cur.px) * slow;
    cur.py += (target.py - cur.py) * slow;
    cur.gx += (target.gx - cur.gx) * fast;
    cur.gy += (target.gy - cur.gy) * fast;
    jar.set(section, "--fx-px", `${cur.px.toFixed(2)}px`);
    jar.set(section, "--fx-py", `${cur.py.toFixed(2)}px`);
    jar.set(section, "--fx-gx", `${cur.gx.toFixed(1)}px`);
    jar.set(section, "--fx-gy", `${cur.gy.toFixed(1)}px`);
    const done = (["px", "py", "gx", "gy"] as const).every((k) => Math.abs(target[k] - cur[k]) < 0.2);
    if (done) {
      raf = 0;
      last = 0;
    } else raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const cleanups: Cleanup[] = [
    listen(window, "pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const r = section.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      jar.set(section, "--fx-glow", inside ? "1" : "0");
      if (!inside) return;
      if (!raf && cur.gx === 0 && cur.gy === 0) {
        // First move: start the glow under the cursor instead of sliding in from the corner.
        cur.gx = e.clientX - r.left;
        cur.gy = e.clientY - r.top;
      }
      target.gx = e.clientX - r.left;
      target.gy = e.clientY - r.top;
      target.px = clamp((e.clientX - (r.left + r.width / 2)) * -0.035, -28, 28);
      target.py = clamp((e.clientY - (r.top + r.height / 2)) * -0.035, -20, 20);
      wake();
    }, { passive: true }),
    listen(document.documentElement, "pointerleave", () => jar.set(section, "--fx-glow", "0")),
  ];

  return () => {
    cancelAnimationFrame(raf);
    runAll(cleanups);
    jar.reset(section);
  };
}

/** World cards tilt toward the cursor, with a shine that follows it. */
export function startCardTilt(jar: StyleJar): Cleanup {
  let current: HTMLElement | null = null;
  const leave = () => {
    if (current) jar.reset(current);
    current = null;
  };
  const cleanups: Cleanup[] = [
    listen(window, "pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const card = e.target instanceof Element ? e.target.closest<HTMLElement>("#worlds li > a") : null;
      if (card !== current) leave();
      if (!card) return;
      current = card;
      const r = card.getBoundingClientRect();
      const x = clamp((e.clientX - r.left) / r.width, 0, 1);
      const y = clamp((e.clientY - r.top) / r.height, 0, 1);
      jar.set(card, "transform", `perspective(900px) rotateX(${((0.5 - y) * 7).toFixed(2)}deg) rotateY(${((x - 0.5) * 9).toFixed(2)}deg) translateY(-3px)`);
      jar.set(card, "--fx-mx", `${(x * 100).toFixed(1)}%`);
      jar.set(card, "--fx-my", `${(y * 100).toFixed(1)}%`);
      jar.set(card, "--fx-shine", "1");
    }, { passive: true }),
    listen(document.documentElement, "pointerleave", leave),
  ];
  return () => {
    runAll(cleanups);
    leave();
  };
}

/** Buttons that lean toward the cursor when it comes close. */
export function startMagnetic(targets: HTMLElement[], jar: StyleJar): Cleanup {
  const release = () => targets.forEach((t) => jar.reset(t));
  const cleanups: Cleanup[] = [
    listen(window, "pointermove", (e) => {
      if (e.pointerType === "touch") return;
      for (const t of targets) {
        const r = t.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const reach = Math.max(r.width, r.height) / 2 + 60;
        const d = Math.hypot(dx, dy);
        if (d >= reach) {
          jar.reset(t);
          continue;
        }
        const pull = 1 - d / reach;
        jar.set(t, "translate", `${clamp(dx * 0.25 * pull, -10, 10).toFixed(2)}px ${clamp(dy * 0.3 * pull, -8, 8).toFixed(2)}px`);
      }
    }, { passive: true }),
    listen(document.documentElement, "pointerleave", release),
  ];
  return () => {
    runAll(cleanups);
    release();
  };
}
