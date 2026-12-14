import { FX_CONFIG } from "../config";
import { startBackdrop } from "../backdrop";
import { StyleJar, hasFinePointer, markRoot, runAll, waitFor, type Cleanup } from "../dom";
import { CORAL, watchHeadings } from "../home/letters";
import { startProbe } from "../home/probe";
import { revealGroups } from "../home/reveal";

/**
 * Teacher view: springy headings, the cursor ring, the star-field backdrop, cards that rise in,
 * student rows that fade in one by one, and a pass count that counts up.
 */

/** Counts a number up from 0 the first time it scrolls into view, then puts back the exact original text. */
function countUp(el: HTMLElement): Cleanup {
  const node = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && /\d/.test(n.textContent ?? ""));
  const original = node?.textContent ?? "";
  const value = parseInt(original.trim(), 10);
  if (!node || !Number.isFinite(value) || value <= 0) return () => {};
  let raf = 0;
  const io = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return;
    io.disconnect();
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 900);
      const eased = 1 - (1 - p) ** 3;
      node.textContent = p < 1 ? String(Math.round(value * eased)) : original;
      raf = p < 1 ? requestAnimationFrame(tick) : 0;
    };
    raf = requestAnimationFrame(tick);
  }, { threshold: 0.6 });
  io.observe(el);
  return () => {
    io.disconnect();
    cancelAnimationFrame(raf);
    node.textContent = original;
  };
}

/** The student table's rows fade in, top to bottom, when the table comes into view. */
function rowsIn(table: HTMLElement): Cleanup {
  const anims: Animation[] = [];
  const io = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return;
    io.disconnect();
    table.querySelectorAll<HTMLElement>("tbody tr").forEach((row, i) => {
      anims.push(
        row.animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], {
          duration: 420,
          delay: Math.min(i, 30) * 28,
          easing: "cubic-bezier(.2,.8,.2,1)",
          fill: "backwards",
        }),
      );
    });
  }, { threshold: 0.1 });
  io.observe(table);
  return () => {
    io.disconnect();
    for (const a of anims) a.cancel();
  };
}

export function startTeacherFx(): Cleanup {
  const cfg = FX_CONFIG.teacher;
  const fine = hasFinePointer();
  const jar = new StyleJar();
  const cleanups: Cleanup[] = [markRoot("teacher"), () => jar.resetAll()];
  if (cfg.coralText) cleanups.push(markRoot("coral"));

  if (fine && cfg.probe) cleanups.push(startProbe());
  if (cfg.backdrop) cleanups.push(startBackdrop(jar));
  cleanups.push(
    waitFor(
      () => document.querySelector<HTMLElement>("main h1"),
      () => {
        if (cfg.headings) {
          cleanups.push(
            watchHeadings(
              () => [...document.querySelectorAll<HTMLElement>("main h1, main h2")],
              jar,
              (el) => ({
                broken: false,
                reward: false,
                intro: el.tagName === "H1" ? "load" : "view",
                coral: cfg.coralText && el.tagName === "H1" ? CORAL.last : undefined,
              }),
            ),
          );
        }
        if (cfg.reveal) {
          cleanups.push(revealGroups([[...document.querySelectorAll<HTMLElement>("main section")]], jar, 110));
          const table = document.querySelector<HTMLElement>("main table");
          if (table) cleanups.push(rowsIn(table));
        }
        if (cfg.countUp) {
          const big = document.querySelector<HTMLElement>("main p.text-4xl");
          if (big) cleanups.push(countUp(big));
        }
      },
    ),
  );
  return () => runAll(cleanups);
}
