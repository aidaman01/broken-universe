import { listen, markRoot, runAll, type Cleanup, type StyleJar } from "./dom";
import { startStarTiles } from "./stars";

/**
 * Lab and teacher pages: a starry sky behind the content (two twinkling layers of real-looking stars),
 * with a soft glow that follows the cursor. The look lives in fx.css; this feeds it the star tiles
 * and the glow position.
 */
export function startBackdrop(jar: StyleJar): Cleanup {
  const main = document.querySelector<HTMLElement>("main");
  if (!main) return () => {};
  const unmark = markRoot("backdrop");
  const target = { x: 0, y: 0, glow: 0 };
  const cur = { x: 0, y: 0, glow: 0 };
  let raf = 0;
  let last = 0;

  const frame = (t: number) => {
    const dt = Math.min(1 / 30, last ? (t - last) / 1000 : 1 / 60);
    last = t;
    const k = 1 - Math.exp(-dt * 10);
    cur.x += (target.x - cur.x) * k;
    cur.y += (target.y - cur.y) * k;
    cur.glow += (target.glow - cur.glow) * (1 - Math.exp(-dt * 4));
    jar.set(main, "--fx-gx", `${cur.x.toFixed(1)}px`);
    jar.set(main, "--fx-gy", `${cur.y.toFixed(1)}px`);
    jar.set(main, "--fx-glow", cur.glow.toFixed(3));
    const done = Math.abs(target.x - cur.x) < 0.3 && Math.abs(target.y - cur.y) < 0.3 && Math.abs(target.glow - cur.glow) < 0.005;
    if (done) {
      raf = 0;
      last = 0;
    } else raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  let client: { x: number; y: number } | null = null;
  /** Points the glow at the cursor, in the page's own coordinates (so it stays put while scrolling). */
  const aim = () => {
    if (!client) return;
    const r = main.getBoundingClientRect();
    if (target.glow === 0) {
      cur.x = client.x - r.left;
      cur.y = client.y - r.top;
    }
    target.x = client.x - r.left;
    target.y = client.y - r.top;
    target.glow = 1;
    wake();
  };

  const cleanups: Cleanup[] = [
    unmark,
    startStarTiles(main, jar),
    listen(window, "pointermove", (e) => {
      if (e.pointerType === "touch") return;
      client = { x: e.clientX, y: e.clientY };
      aim();
    }, { passive: true }),
    listen(window, "scroll", aim, { passive: true }),
    listen(document.documentElement, "pointerleave", () => {
      client = null;
      target.glow = 0;
      wake();
    }),
  ];
  return () => {
    cancelAnimationFrame(raf);
    runAll(cleanups);
    jar.reset(main);
  };
}
