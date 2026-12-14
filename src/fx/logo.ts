import { clamp, stepSpring, type Spring } from "./physics";
import { listen, runAll, type Cleanup, type StyleJar } from "./dom";
import { createPlanet, type Detail } from "./planet";

/**
 * The logo as a 3D "broken planet" that spins on its own axis (see planet.ts), in two sizes.
 * Both are drawn by the effects layer on top of the app: the original <Logo /> is only hidden
 * while the effects run, never changed.
 */

/** Runs a planet on a canvas: redraws every frame (or every other one for the small logo) while visible. */
function animate(canvas: HTMLCanvasElement, detail: Detail, input: () => { near: number; px: number; py: number }, fps = 60): Cleanup {
  const planet = createPlanet(canvas, detail);
  let raf = 0;
  let last = 0;
  let drawnAt = 0;
  let visible = true;
  const start = performance.now();

  const frame = (t: number) => {
    raf = 0;
    if (!visible) return;
    if (t - drawnAt >= 1000 / fps - 2) {
      const dt = Math.min(1 / 20, last ? (t - last) / 1000 : 1 / 60);
      last = t;
      drawnAt = t;
      planet.draw({ dt, time: (t - start) / 1000, ...input() });
    }
    raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };

  planet.resize();
  const ro = new ResizeObserver(() => planet.resize());
  ro.observe(canvas);
  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting) && canvas.offsetWidth > 0;
    if (visible) run();
  });
  io.observe(canvas);
  // Light and dark mode: re-read the theme colours.
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  const onScheme = () => planet.refreshPalette();
  scheme.addEventListener("change", onScheme);

  run();
  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    scheme.removeEventListener("change", onScheme);
  };
}

/* ---------------- Small logo (header) ---------------- */

/** Puts the spinning small logo in place of the header logo (the original is hidden, not removed). */
export function startMiniLogo(jar: StyleJar): Cleanup {
  const original = document.querySelector<SVGSVGElement>("header a[href='/'] > svg");
  const link = original?.parentElement;
  if (!original || !link) return () => {};
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = `${original.getAttribute("class") ?? ""} fx-logo-mini`;
  link.insertBefore(canvas, original);
  jar.set(original, "display", "none");

  // Hovering the brand name spins the planet up.
  let hover = 0;
  let near = 0;
  const cleanups: Cleanup[] = [
    listen(link, "pointerenter", () => {
      hover = 1;
    }),
    listen(link, "pointerleave", () => {
      hover = 0;
    }),
    animate(
      canvas,
      "mini",
      () => {
        near += (hover - near) * 0.12;
        return { near, px: 0, py: 0 };
      },
      30,
    ),
  ];
  return () => {
    runAll(cleanups);
    canvas.remove();
    jar.reset(original);
  };
}

/* ---------------- Large logo (home hero) ---------------- */

/**
 * The large logo on the right of the home hero. The planet spins on its axis; the whole scene tilts
 * toward the cursor with three layers of depth, and everything turns faster when the cursor comes close.
 */
export function startHeroLogo(hero: HTMLElement): Cleanup {
  const wrap = document.createElement("div");
  wrap.className = "fx-hero-logo";
  wrap.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  wrap.appendChild(canvas);
  hero.appendChild(wrap);

  const tilt = { x: { value: 0, velocity: 0 } as Spring, y: { value: 0, velocity: 0 } as Spring };
  let target = { x: 0, y: 0, near: 0 };
  let near = 0;
  let last = performance.now();

  const cleanups: Cleanup[] = [
    listen(window, "pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      target = {
        x: clamp((e.clientX - cx) / (window.innerWidth / 2), -1, 1),
        y: clamp((e.clientY - cy) / (window.innerHeight / 2), -1, 1),
        near: clamp(1 - Math.hypot(e.clientX - cx, e.clientY - cy) / (r.width * 0.9), 0, 1),
      };
    }, { passive: true }),
    listen(document.documentElement, "pointerleave", () => {
      target = { x: 0, y: 0, near: 0 };
    }),
    animate(canvas, "full", () => {
      const now = performance.now();
      const dt = Math.min(1 / 20, (now - last) / 1000);
      last = now;
      stepSpring(tilt.x, target.x, 60, 14, dt);
      stepSpring(tilt.y, target.y, 60, 14, dt);
      near += (target.near - near) * (1 - Math.exp(-dt * 4));
      canvas.style.transform = `perspective(900px) rotateY(${(tilt.x.value * 14).toFixed(2)}deg) rotateX(${(-tilt.y.value * 12).toFixed(2)}deg)`;
      return { near, px: tilt.x.value, py: tilt.y.value };
    }),
  ];

  return () => {
    runAll(cleanups);
    wrap.remove();
  };
}
