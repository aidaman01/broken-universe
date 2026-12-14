import type { Cleanup, StyleJar } from "../dom";

/**
 * Items rise into place, one after another within each group, as they scroll into view.
 * Items are only hidden once this runs, and fx.css only hides them while <html data-fx> is set,
 * so without JavaScript (or with the effects off) everything is simply visible.
 */
export function revealGroups(
  groups: HTMLElement[][],
  jar: StyleJar,
  stepMs = 90,
  /** After this long, show everything still waiting (for working pages, where blank space while scrolling would get in the way). */
  settleAfterMs?: number,
): Cleanup {
  if (!("IntersectionObserver" in window)) return () => {};
  const items = groups.flatMap((group) =>
    group.map((el, i) => {
      el.dataset.fxReveal = "out";
      jar.set(el, "--fx-delay", `${Math.min(i, 6) * stepMs}ms`);
      return el;
    }),
  );
  const timers: number[] = [];
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target;
        if (!entry.isIntersecting || !(el instanceof HTMLElement)) continue;
        el.dataset.fxReveal = "in";
        io.unobserve(el);
        // Once it has arrived, drop the stagger so hover effects respond straight away.
        timers.push(window.setTimeout(() => jar.set(el, "--fx-delay", "0ms"), 1400));
      }
    },
    { rootMargin: "0px 0px -6% 0px", threshold: 0.08 },
  );
  for (const el of items) io.observe(el);
  if (settleAfterMs !== undefined) {
    timers.push(
      window.setTimeout(() => {
        io.disconnect();
        for (const el of items) {
          if (el.dataset.fxReveal !== "out") continue;
          jar.set(el, "--fx-delay", "0ms");
          el.dataset.fxReveal = "in";
        }
      }, settleAfterMs),
    );
  }
  return () => {
    io.disconnect();
    timers.forEach(clearTimeout);
    for (const el of items) {
      delete el.dataset.fxReveal;
      jar.reset(el);
    }
  };
}

/** Home: the "How it works" steps and the world cards. */
export function startReveal(jar: StyleJar): Cleanup {
  const groups = [...document.querySelectorAll<HTMLElement>("main ol, #worlds ul")].map((list) =>
    [...list.children].filter((el): el is HTMLElement => el instanceof HTMLElement),
  );
  return revealGroups(groups, jar);
}
